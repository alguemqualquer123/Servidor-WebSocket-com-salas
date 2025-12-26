import { generateId } from './utils.js';

export class ConnectionManager {
  constructor() {
    this.connections = new Map();
  }

  add(ws) {
    const clientId = generateId();
    this.connections.set(clientId, {
      ws,
      rooms: new Set(),
      metadata: {}
    });
    return clientId;
  }

  get(clientId) {
    return this.connections.get(clientId);
  }

  remove(clientId) {
    const connection = this.connections.get(clientId);
    if (connection) {
      this.connections.delete(clientId);
      return Array.from(connection.rooms);
    }
    return [];
  }

  addToRoom(clientId, roomId) {
    const connection = this.connections.get(clientId);
    if (connection) {
      connection.rooms.add(roomId);
      return true;
    }
    return false;
  }

  removeFromRoom(clientId, roomId) {
    const connection = this.connections.get(clientId);
    if (connection) {
      connection.rooms.delete(roomId);
      return true;
    }
    return false;
  }

  getClientRooms(clientId) {
    const connection = this.connections.get(clientId);
    return connection ? Array.from(connection.rooms) : [];
  }

  setMetadata(clientId, key, value) {
    const connection = this.connections.get(clientId);
    if (connection) {
      connection.metadata[key] = value;
    }
  }

  getMetadata(clientId, key) {
    const connection = this.connections.get(clientId);
    return connection ? connection.metadata[key] : undefined;
  }

  isConnected(clientId) {
    return this.connections.has(clientId);
  }

  getConnectionCount() {
    return this.connections.size;
  }

  getAllClientIds() {
    return Array.from(this.connections.keys());
  }
}
