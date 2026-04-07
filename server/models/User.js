const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  socketId: {
    type: String,
    required: true,
    unique: true
  },
  username: {
    type: String,
    required: true
  },
  avatarColor: {
    type: String,
    default: '#6C63FF'
  },
  position: {
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 }
  },
  isOnline: {
    type: Boolean,
    default: true
  },
  connectedTo: [{
    type: String  // array of socketIds this user is connected to
  }],
  joinedAt: {
    type: Date,
    default: Date.now
  }
});

// Clean up old sessions on server start
userSchema.statics.cleanupSessions = async function() {
  await this.deleteMany({});
};

module.exports = mongoose.model('User', userSchema);
