let ioInstance = null;

function initSocket(io) {
  ioInstance = io;

  io.on('connection', (socket) => {
    console.log(`[WEBSOCKET] Client connecté : ${socket.id}`);

    socket.on('subscribe:device', (deviceId) => {
      socket.join(`device:${deviceId}`);
      console.log(`[WEBSOCKET] Socket ${socket.id} abonné au device ${deviceId}`);
    });

    socket.on('unsubscribe:device', (deviceId) => {
      socket.leave(`device:${deviceId}`);
    });

    socket.on('disconnect', () => {
      console.log(`[WEBSOCKET] Client déconnecté : ${socket.id}`);
    });
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

// Diffuse une mesure en temps réel
function broadcastMeasurement(deviceId, data) {
  if (ioInstance) {
    ioInstance.emit('measurement:new', { deviceId, data });
    ioInstance.to(`device:${deviceId}`).emit('device:telemetry', data);
  }
}

// Diffuse l'état de la pompe
function broadcastPumpState(deviceId, state) {
  if (ioInstance) {
    ioInstance.emit('pump:state', { deviceId, state });
  }
}

// Diffuse le statut en ligne/hors ligne
function broadcastDeviceStatus(deviceId, status) {
  if (ioInstance) {
    ioInstance.emit('device:status', { deviceId, status });
  }
}

// Diffuse une nouvelle alerte
function broadcastAlert(alert) {
  if (ioInstance) {
    ioInstance.emit('alert:new', alert);
  }
}

module.exports = {
  initSocket,
  getIO,
  broadcastMeasurement,
  broadcastPumpState,
  broadcastDeviceStatus,
  broadcastAlert
};
