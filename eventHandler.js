import { createMessage } from './utils.js';

export class EventHandler {
  constructor(connectionManager, roomManager) {
    this.connectionManager = connectionManager;
    this.roomManager = roomManager;
  }

  handleJoinRoom(clientId, data) {
    const { roomId, username } = data;
    
    if (!roomId) {
      return this.createError('Room ID is required');
    }

    this.connectionManager.addToRoom(clientId, roomId);
    this.roomManager.addMember(roomId, clientId);
    
    if (username) {
      this.connectionManager.setMetadata(clientId, 'username', username);
    }

    const members = this.roomManager.getMembers(roomId);
    
    this.broadcastToRoom(roomId, 'user_joined', {
      clientId,
      username,
      roomId,
      memberCount: members.length
    }, clientId);

    return {
      success: true,
      roomId,
      clientId,
      memberCount: members.length
    };
  }

  handleLeaveRoom(clientId, data) {
    const { roomId } = data;
    
    if (!roomId) {
      return this.createError('Room ID is required');
    }

    if (!this.roomManager.isMember(roomId, clientId)) {
      return this.createError('Not a member of this room');
    }

    const username = this.connectionManager.getMetadata(clientId, 'username');
    
    this.connectionManager.removeFromRoom(clientId, roomId);
    const result = this.roomManager.removeMember(roomId, clientId);

    if (!result.empty) {
      this.broadcastToRoom(roomId, 'user_left', {
        clientId,
        username,
        roomId,
        memberCount: this.roomManager.getMemberCount(roomId)
      });
    }

    return {
      success: true,
      roomId,
      clientId
    };
  }

  handleMessage(clientId, data) {
    const { roomId, message } = data;
    
    if (!roomId) {
      return this.createError('Room ID is required');
    }

    if (!this.roomManager.isMember(roomId, clientId)) {
      return this.createError('Not a member of this room');
    }

    const username = this.connectionManager.getMetadata(clientId, 'username');

    this.broadcastToRoom(roomId, 'message', {
      clientId,
      username,
      roomId,
      message,
      timestamp: Date.now()
    }, clientId);

    return {
      success: true,
      roomId,
      clientId
    };
  }

  handleGetRooms(clientId) {
    const rooms = this.connectionManager.getClientRooms(clientId);
    return {
      success: true,
      rooms,
      clientId
    };
  }

  handleGetMembers(clientId, data) {
    const { roomId } = data;
    
    if (!roomId) {
      return this.createError('Room ID is required');
    }

    const members = this.roomManager.getMembers(roomId);
    const memberDetails = members.map(memberId => ({
      clientId: memberId,
      username: this.connectionManager.getMetadata(memberId, 'username')
    }));

    return {
      success: true,
      roomId,
      members: memberDetails,
      memberCount: members.length
    };
  }

  handleDisconnect(clientId) {
    const rooms = this.connectionManager.getClientRooms(clientId);
    const username = this.connectionManager.getMetadata(clientId, 'username');

    rooms.forEach(roomId => {
      const result = this.roomManager.removeMember(roomId, clientId);
      
      if (!result.empty) {
        this.broadcastToRoom(roomId, 'user_left', {
          clientId,
          username,
          roomId,
          memberCount: this.roomManager.getMemberCount(roomId),
          reason: 'disconnect'
        });
      }
    });

    this.connectionManager.remove(clientId);
  }

  broadcastToRoom(roomId, type, data, excludeClientId = null) {
    const members = this.roomManager.getMembers(roomId);
    const message = createMessage(type, data);

    members.forEach(memberId => {
      if (memberId !== excludeClientId) {
        const connection = this.connectionManager.get(memberId);
        if (connection && connection.ws.readyState === 1) {
          try {
            connection.ws.send(message);
          } catch (error) {
            console.error(`Failed to send to ${memberId}:`, error.message);
          }
        }
      }
    });
  }

  sendToClient(clientId, type, data) {
    const connection = this.connectionManager.get(clientId);
    if (connection && connection.ws.readyState === 1) {
      try {
        connection.ws.send(createMessage(type, data));
        return true;
      } catch (error) {
        console.error(`Failed to send to ${clientId}:`, error.message);
        return false;
      }
    }
    return false;
  }

  createError(message) {
    return {
      success: false,
      error: message
    };
  }
}
