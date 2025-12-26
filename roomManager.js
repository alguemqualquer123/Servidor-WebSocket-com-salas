export class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  createRoom(roomId) {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, {
        members: new Set(),
        metadata: {},
        created: Date.now()
      });
      return true;
    }
    return false;
  }

  deleteRoom(roomId) {
    return this.rooms.delete(roomId);
  }

  addMember(roomId, clientId) {
    let room = this.rooms.get(roomId);
    if (!room) {
      this.createRoom(roomId);
      room = this.rooms.get(roomId);
    }
    room.members.add(clientId);
    return true;
  }

  removeMember(roomId, clientId) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.members.delete(clientId);
      if (room.members.size === 0) {
        this.deleteRoom(roomId);
        return { empty: true };
      }
      return { empty: false };
    }
    return { empty: true };
  }

  getMembers(roomId) {
    const room = this.rooms.get(roomId);
    return room ? Array.from(room.members) : [];
  }

  getMemberCount(roomId) {
    const room = this.rooms.get(roomId);
    return room ? room.members.size : 0;
  }

  isMember(roomId, clientId) {
    const room = this.rooms.get(roomId);
    return room ? room.members.has(clientId) : false;
  }

  getAllRooms() {
    return Array.from(this.rooms.keys());
  }

  getRoomCount() {
    return this.rooms.size;
  }

  setMetadata(roomId, key, value) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.metadata[key] = value;
    }
  }

  getMetadata(roomId, key) {
    const room = this.rooms.get(roomId);
    return room ? room.metadata[key] : undefined;
  }

  roomExists(roomId) {
    return this.rooms.has(roomId);
  }
}
