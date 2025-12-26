import { WebSocketServer } from 'ws';
import { ConnectionManager } from './connectionManager.js';
import { RoomManager } from './roomManager.js';
import { EventHandler } from './eventHandler.js';
import { parseMessage, createMessage } from './utils.js';

const PORT = process.env.PORT || 8080;

class WebSocketRoomServer {
  constructor(port) {
    this.port = port;
    this.wss = null;
    this.connectionManager = new ConnectionManager();
    this.roomManager = new RoomManager();
    this.eventHandler = new EventHandler(this.connectionManager, this.roomManager);
    this.heartbeatInterval = null;
  }

  start() {
    this.wss = new WebSocketServer({ port: this.port });

    this.wss.on('listening', () => {
      console.log(`WebSocket server running on port ${this.port}`);
    });

    this.wss.on('connection', (ws) => {
      this.handleConnection(ws);
    });

    this.wss.on('error', (error) => {
      console.error('WebSocket server error:', error);
    });

    this.startHeartbeat();

    process.on('SIGINT', () => this.shutdown());
    process.on('SIGTERM', () => this.shutdown());
  }

  handleConnection(ws) {
    const clientId = this.connectionManager.add(ws);
    
    ws.isAlive = true;
    
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    this.sendToClient(ws, 'connected', { clientId });

    ws.on('message', (data) => {
      this.handleMessage(clientId, data);
    });

    ws.on('close', () => {
      this.handleClose(clientId);
    });

    ws.on('error', (error) => {
      console.error(`Client ${clientId} error:`, error.message);
    });
  }

  handleMessage(clientId, data) {
    const message = parseMessage(data.toString());
    
    if (!message || !message.type) {
      return this.sendError(clientId, 'Invalid message format');
    }

    let response;

    switch (message.type) {
      case 'join_room':
        response = this.eventHandler.handleJoinRoom(clientId, message.data);
        break;
      case 'leave_room':
        response = this.eventHandler.handleLeaveRoom(clientId, message.data);
        break;
      case 'message':
        response = this.eventHandler.handleMessage(clientId, message.data);
        break;
      case 'get_rooms':
        response = this.eventHandler.handleGetRooms(clientId);
        break;
      case 'get_members':
        response = this.eventHandler.handleGetMembers(clientId, message.data);
        break;
      case 'ping':
        response = { success: true, pong: true };
        break;
      default:
        response = { success: false, error: 'Unknown message type' };
    }

    if (response) {
      this.eventHandler.sendToClient(clientId, `${message.type}_response`, response);
    }
  }

  handleClose(clientId) {
    this.eventHandler.handleDisconnect(clientId);
    console.log(`Client disconnected: ${clientId}`);
  }

  sendToClient(ws, type, data) {
    if (ws.readyState === 1) {
      try {
        ws.send(createMessage(type, data));
      } catch (error) {
        console.error('Failed to send message:', error.message);
      }
    }
  }

  sendError(clientId, errorMessage) {
    this.eventHandler.sendToClient(clientId, 'error', { error: errorMessage });
  }

  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      this.wss.clients.forEach((ws) => {
        if (ws.isAlive === false) {
          return ws.terminate();
        }
        ws.isAlive = false;
        ws.ping();
      });
    }, 30000);
  }

  shutdown() {
    console.log('\nShutting down server...');
    
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    this.wss.clients.forEach((ws) => {
      ws.close(1000, 'Server shutting down');
    });

    this.wss.close(() => {
      console.log('Server closed');
      process.exit(0);
    });

    setTimeout(() => {
      console.error('Forcing shutdown');
      process.exit(1);
    }, 5000);
  }
}

const server = new WebSocketRoomServer(PORT);
server.start();
