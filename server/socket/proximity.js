/**
 * Proximity Detection Module
 * Calculates distances between users and determines connections
 */

const PROXIMITY_RADIUS = parseInt(process.env.PROXIMITY_RADIUS) || 220;

/**
 * Calculate Euclidean distance between two points
 */
function getDistance(pos1, pos2) {
  const dx = pos1.x - pos2.x;
  const dy = pos1.y - pos2.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Check proximity between all users and return connection changes
 * @param {Map} users - Map of socketId -> user data
 * @param {string} movedUserId - The user who just moved
 * @returns {Object} { newConnections: [], disconnections: [] }
 */
function checkProximity(users, movedUserId) {
  const movedUser = users.get(movedUserId);
  if (!movedUser) return { newConnections: [], disconnections: [] };

  const newConnections = [];
  const disconnections = [];

  for (const [otherId, otherUser] of users) {
    if (otherId === movedUserId) continue;

    const distance = getDistance(movedUser.position, otherUser.position);
    const wasConnected = movedUser.connectedTo && movedUser.connectedTo.includes(otherId);

    if (distance < PROXIMITY_RADIUS && !wasConnected) {
      // New connection
      newConnections.push({
        user1: movedUserId,
        user2: otherId,
        distance
      });
    } else if (distance >= PROXIMITY_RADIUS && wasConnected) {
      // Disconnection
      disconnections.push({
        user1: movedUserId,
        user2: otherId,
        distance
      });
    }
  }

  return { newConnections, disconnections };
}

/**
 * Generate a chat room ID for two users (consistent regardless of order)
 */
function getChatRoomId(userId1, userId2) {
  return [userId1, userId2].sort().join('_');
}

module.exports = {
  getDistance,
  checkProximity,
  getChatRoomId,
  PROXIMITY_RADIUS
};
