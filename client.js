import WebSocket from 'ws';
import { parseMessage, createMessage, calculateBackoff } from './utils.js';

class WebSocketClient {
  constructor(url, options = {}) {
    this.url = url;
    this.ws = null;
    this.clientId = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = options.maxReconnectAttempts || Infinity;
    this.baseDelay = options.baseDelay || 1000;
    this.maxDelay = options.maxDelay || 30000;
    this.autoReconnect = options.autoReconnect !== false;
    this.rooms = new Set();
    this.username = options.username || `User_${Date.now()}`;
    this.messageHandlers = new Map();
    this.isIntentionalClose = false;
    this.isConnected = false;
    this.reconnectTimer = null;
    this.pingInterval = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url);
        this.isIntentionalClose = false;

        this.ws.on('open', () => {
          console.log('Connected to server');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this.startPing();
        });

        this.ws.on('message', (data) => {
          this.handleMessage(data);
        });

        this.ws.on('close', (code, reason) => {
          this.handleClose(code, reason);
        });

        this.ws.on('error', (error) => {
          console.error('WebSocket error:', error.message);
          if (!this.isConnected) {
            reject(error);
          }
        });

        this.on('connected', (data) => {
          this.clientId = data.clientId;
          console.log(`Client ID: ${this.clientId}`);
          resolve(this.clientId);
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  handleMessage(data) {
    const message = parseMessage(data.toString());
    
    if (!message || !message.type) {
      return;
    }

    const handlers = this.messageHandlers.get(message.type);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(message.data);
        } catch (error) {
          console.error(`Handler error for ${message.type}:`, error.message);
        }
      });
    }
  }

  handleClose(code, reason) {
    console.log(`Disconnected: ${code} ${reason}`);
    this.isConnected = false;
    this.stopPing();

    if (!this.isIntentionalClose && this.autoReconnect) {
      this.scheduleReconnect();
    }
  }

  scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('Max reconnection attempts reached');
      return;
    }

    const delay = calculateBackoff(this.reconnectAttempts, this.baseDelay, this.maxDelay);
    console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts + 1})`);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++;
      this.reconnect();
    }, delay);
  }

  async reconnect() {
    try {
      await this.connect();
      await this.rejoinRooms();
    } catch (error) {
      console.error('Reconnection failed:', error.message);
      if (this.autoReconnect) {
        this.scheduleReconnect();
      }
    }
  }

  async rejoinRooms() {
    if (this.rooms.size === 0) {
      return;
    }

    console.log(`Rejoining ${this.rooms.size} rooms...`);
    const roomArray = Array.from(this.rooms);
    
    for (const roomId of roomArray) {
      try {
        await this.joinRoom(roomId);
      } catch (error) {
        console.error(`Failed to rejoin room ${roomId}:`, error.message);
      }
    }
  }

  joinRoom(roomId) {
    return new Promise((resolve, reject) => {
      if (!this.isConnected) {
        return reject(new Error('Not connected'));
      }

      this.send('join_room', { roomId, username: this.username });

      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error('Join room timeout'));
      }, 5000);

      const handler = (data) => {
        cleanup();
        if (data.success) {
          this.rooms.add(roomId);
          resolve(data);
        } else {
          reject(new Error(data.error || 'Failed to join room'));
        }
      };

      const cleanup = () => {
        clearTimeout(timeout);
        this.off('join_room_response', handler);
      };

      this.once('join_room_response', handler);
    });
  }

  leaveRoom(roomId) {
    return new Promise((resolve, reject) => {
      if (!this.isConnected) {
        return reject(new Error('Not connected'));
      }

      this.send('leave_room', { roomId });

      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error('Leave room timeout'));
      }, 5000);

      const handler = (data) => {
        cleanup();
        if (data.success) {
          this.rooms.delete(roomId);
          resolve(data);
        } else {
          reject(new Error(data.error || 'Failed to leave room'));
        }
      };

      const cleanup = () => {
        clearTimeout(timeout);
        this.off('leave_room_response', handler);
      };

      this.once('leave_room_response', handler);
    });
  }

  sendMessage(roomId, message) {
    if (!this.isConnected) {
      throw new Error('Not connected');
    }

    this.send('message', { roomId, message });
  }

  send(type, data) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket is not connected');
    }

    this.ws.send(createMessage(type, data));
  }

  on(event, handler) {
    if (!this.messageHandlers.has(event)) {
      this.messageHandlers.set(event, new Set());
    }
    this.messageHandlers.get(event).add(handler);
  }

  once(event, handler) {
    const wrappedHandler = (data) => {
      this.off(event, wrappedHandler);
      handler(data);
    };
    this.on(event, wrappedHandler);
  }

  off(event, handler) {
    const handlers = this.messageHandlers.get(event);
    if (handlers) {
      handlers.delete(handler);
      if (handlers.size === 0) {
        this.messageHandlers.delete(event);
      }
    }
  }

  startPing() {
    this.pingInterval = setInterval(() => {
      if (this.isConnected) {
        try {
          this.send('ping', {});
        } catch (error) {
          console.error('Ping failed:', error.message);
        }
      }
    }, 25000);
  }

  stopPing() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  disconnect() {
    this.isIntentionalClose = true;
    this.autoReconnect = false;
    
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.stopPing();

    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }

    this.rooms.clear();
    this.isConnected = false;
  }
}

async function main() {
  const client = new WebSocketClient('ws://localhost:8080', {
    username: 'TestUser',
    autoReconnect: true,
    maxReconnectAttempts: 10
  });

  client.on('user_joined', (data) => {
    console.log(`User joined room: ${data.username} in ${data.roomId}`);
  });

  client.on('user_left', (data) => {
    console.log(`User left room: ${data.username} from ${data.roomId}`);
  });

  client.on('message', (data) => {
    console.log(`[${data.roomId}] ${data.username}: ${data.message}`);
  });

  try {
    await client.connect();
    
    await client.joinRoom('room1');
    console.log('Joined room1');

    await client.joinRoom('room2');
    console.log('Joined room2');

    client.sendMessage('room1', 'Hello from room1!');
    client.sendMessage('room2', 'Hello from room2!');

    setTimeout(async () => {
      await client.leaveRoom('room1');
      console.log('Left room1');
    }, 5000);

  } catch (error) {
    console.error('Client error:', error.message);
  }

  process.on('SIGINT', () => {
    console.log('\nDisconnecting...');
    client.disconnect();
    process.exit(0);
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { WebSocketClient };
