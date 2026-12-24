
const LocalServer = Capacitor.registerPlugin("LocalServer");

let socket = null;
let isHost = false;

// Receive messages from the host's native server
async function setupHostNetwork() {
  isHost = true;

  await LocalServer.addListener("clientMessage", event => {
    handleNetworkMessage(event);
  });

  await LocalServer.addListener("clientConnected", event => {
    handleNetworkMessage({
      type: "CONNECTED",
      clientId: event.clientId
    });
  });

  await LocalServer.addListener("clientDisconnected", event => {
    handleNetworkMessage({
      type: "DISCONNECTED",
      clientId: event.clientId
    });
  });
}

// Start local server
async function startLocalServer() {
  await setupHostNetwork();

  const result = await LocalServer.start({
    port: 8765
  });

  return result;
}

// Connect as a player
async function connectToHost(ip, name) {
  try {
    socket = new WebSocket(`ws://${ip}:8765`);

    socket.onopen = () => {
      socket.send(JSON.stringify({
        type: "JOIN",
        name: name
      }));
    };

    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      handleNetworkMessage(message);
    };

    socket.onerror = () => {
      alert("Connection failed. Check the host IP.");
    };

    socket.onclose = () => {
      alert("Disconnected from host.");
    };

  } catch (error) {
    alert("Unable to connect.");
  }
}

// Send a message to the host
function sendToHost(message) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

// Host broadcasts to everyone
async function broadcast(message) {
  if (!isHost) return;

  await LocalServer.broadcast({
    message: JSON.stringify(message)
  });
}

// Host sends to one player
async function sendToPlayer(clientId, message) {
  await LocalServer.sendTo({
    clientId,
    message: JSON.stringify(message)
  });
}
