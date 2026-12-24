
let players = [];
let deck = [];
let round = 1;
let gameStarted = false;
let alertActive = false;
let matchPlayer = null;
let reactionTimes = {};
let deadline = 0;
let activeTurn = 0;

let myPlayerId = null;
let hostMode = false;
let hostIP = "";
let roomCode = "";

// Generate room code
function generateRoomCode() {
  return Math.random().toString(36)
    .substring(2, 6).toUpperCase();
}

// Host a game
async function hostGame() {
  try {
    hostMode = true;
    roomCode = generateRoomCode();

    const result = await startLocalServer();

    hostIP = result.ip;

    const hostPlayer = {
      id: "host",
      name: "Host",
      hand: [],
      connected: true
    };

    players = [hostPlayer];
    myPlayerId = "host";

    document.getElementById("roomCode").textContent = roomCode;
    document.getElementById("hostAddress").textContent = hostIP;

    updateLobby();

  } catch (error) {
    alert("Server could not start: " + error.message);
  }
}

// Update lobby
function updateLobby() {
  const list = document.getElementById("playerList");

  list.innerHTML = "";

  players.forEach(player => {
    const item = document.createElement("div");

    item.className = "player-item";
    item.textContent = player.name;

    list.appendChild(item);
  });

  document.getElementById("startBtn")
    .classList.toggle("hidden", !hostMode);
}

// Handle all incoming messages
async function handleNetworkMessage(message) {
  if (message.type === "CONNECTED" && hostMode) {
    return;
  }

  if (message.type === "JOIN" && hostMode) {
    if (players.length >= 12 || gameStarted) {
      return;
    }

    const player = {
      id: message.clientId,
      name: String(message.name || "Player").slice(0, 16),
      hand: [],
      connected: true
    };

    if (!players.some(p => p.id === player.id)) {
      players.push(player);
    }

    await sendToPlayer(player.id, {
      type: "WELCOME",
      id: player.id,
      roomCode
    });

    await broadcast({
      type: "LOBBY_UPDATE",
      players: players.map(p => ({
        id: p.id,
        name: p.name
      }))
    });

    updateLobby();
    return;
  }

  if (message.type === "START_GAME" && hostMode) {
    return;
  }

  if (message.type === "PICK_CARD" && hostMode) {
    handlePick(message);
    return;
  }

  if (message.type === "MATCH" && hostMode) {
    acceptMatch(message.playerId);
    return;
  }

  if (message.type === "REACTION" && hostMode) {
    acceptReaction(message);
    return;
  }

  if (message.type === "DISCONNECTED" && hostMode) {
    removePlayer(message.clientId);
    return;
  }

  // Client receives host updates
  switch (message.type) {
    case "WELCOME":
      myPlayerId = message.id;
      break;

    case "LOBBY_UPDATE":
      players = message.players;
      updateLobby();
      break;

    case "DEAL":
    case "CARD_UPDATE":
      updateMyHand(message);
      break;

    case "ALERT":
      showAlert(message);
      break;

    case "RESULT":
      showResult(message);
      break;

    case "GAME_OVER":
      showWinner(message);
      break;
  }
}

// Start a new round
async function startGame() {
  if (!hostMode || players.length < 2) {
    alert("At least 2 players are needed.");
    return;
  }

  gameStarted = true;
  round++;

  deck = shuffleDeck(createDeck());

  players.forEach(player => {
    player.hand = deck.splice(0, 4);
  });

  activeTurn = 0;

  await broadcast({
    type: "START_GAME",
    round
  });

  await sendHands();
}

// Send each player their own hand
async function sendHands() {
  for (const player of players) {
    const message = {
      type: "DEAL",
      cards: player.hand
    };

    if (player.id === "host") {
      updateMyHand(message);
    } else {
      await sendToPlayer(player.id, message);
    }
  }

  showScreen("gameScreen");
}

// Display private hand
function updateMyHand(message) {
  const area = document.getElementById("myCards");

  area.innerHTML = "";

  message.cards.forEach(card => {
    const element = document.createElement("div");

    element.className = "card";
    element.textContent = card.shape;

    area.appendChild(element);
  });
}

// Select a card
function handlePick(message) {
  if (!gameStarted || alertActive) return;

  const owner = players.find(p => p.id === message.ownerId);
  const picker = players.find(p => p.id === message.playerId);

  if (!owner || !picker) return;

  if (!Number.isInteger(message.index)) return;

  if (message.index < 0 || message.index >= owner.hand.length) {
    return;
  }

  // Move one card between players
  const card = owner.hand.splice(message.index, 1)[0];

  picker.hand.push(card);

  sendHands();
}

// Claim a match
async function claimMatch(playerId = myPlayerId) {
  if (hostMode) {
    acceptMatch(playerId);
  } else {
    sendToHost({
      type: "MATCH",
      playerId: myPlayerId
    });
  }
}

// Server-side match validation
async function acceptMatch(playerId) {
  if (!gameStarted || alertActive) return;

  const player = players.find(p => p.id === playerId);

  if (!player || player.hand.length !== 4) return;

  const shape = player.hand[0].shape;

  const valid = player.hand.every(card => card.shape === shape);

  if (!valid) return;

  alertActive = true;
  gameStarted = false;
  matchPlayer = playerId;

  reactionTimes = {};
  deadline = Date.now() + 10000;

  await broadcast({
    type: "ALERT",
    playerId,
    deadline
  });

  showAlert({ playerId, deadline });

  setTimeout(finishReaction, 10000);
}

// Display alert
function showAlert(message) {
  showScreen("alertScreen");

  document.getElementById("edgeGlow").className = "red";

  const ball = document.getElementById("redBall");

  ball.classList.toggle("hidden", message.playerId === myPlayerId);
}

// Send reaction time
let alertStart = 0;

function sendReaction() {
  if (!alertActive && !document.getElementById("alertScreen")
    .classList.contains("hidden")) return;

  const elapsed = Math.max(0, Date.now() - alertStart);

  if (hostMode) {
    acceptReaction({
      playerId: myPlayerId,
      milliseconds: elapsed
    });
  } else {
    sendToHost({
      type: "REACTION",
      playerId: myPlayerId,
      milliseconds: elapsed
    });
  }

  document.getElementById("redBall").classList.add("hidden");
}

// Accept reaction
function acceptReaction(message) {
  if (!alertActive || !deadline) return;

  if (Date.now() > deadline) return;

  if (message.playerId === matchPlayer) return;

  if (!Number.isFinite(message.milliseconds)) return;

  if (message.milliseconds < 0 ||
      message.milliseconds > 10000) return;

  if (reactionTimes[message.playerId] !== undefined) return;

  reactionTimes[message.playerId] = message.milliseconds;
}

// Finish reaction round
async function finishReaction() {
  if (!alertActive) return;

  alertActive = false;

  const remaining = players.filter(p =>
    p.id !== matchPlayer && p.connected
  );

  // Missing reaction counts as 10 seconds
  let slowest = null;
  let slowestTime = -1;

  remaining.forEach(player => {
    const time = reactionTimes[player.id] ?? 10000;

    if (time >= slowestTime) {
      slowestTime = time;
      slowest = player;
    }
  });

  if (slowest) {
    removePlayer(slowest.id);
  }

  if (players.length <= 1) {
    await broadcast({
      type: "GAME_OVER",
      winner: players[0]?.name || "No winner"
    });

    showWinner({
      winner: players[0]?.name || "No winner"
    });

    return;
  }

  await broadcast({
    type: "RESULT",
    out: slowest?.name || "None"
  });

  showResult({
    out: slowest?.name || "None"
  });
}

// Remove disconnected or eliminated player
function removePlayer(id) {
  players = players.filter(p => p.id !== id);

  updateLobby();
}

// Result display
function showResult(message) {
  showScreen("resultScreen");

  document.getElementById("outPlayer").textContent =
    message.out + " is OUT!";

  document.getElementById("continueBtn")
    .classList.toggle("hidden", !hostMode);
}

// Winner display
function showWinner(message) {
  showScreen("resultScreen");

  document.getElementById("outPlayer").textContent =
    "WINNER: " + message.winner;

  document.getElementById("continueBtn")
    .classList.add("hidden");
}

// Next round
function requestNextRound() {
  if (!hostMode) return;

  startGame();
}

// Lobby disconnect handling
function showScreen(id) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.add("hidden");
  });

  document.getElementById(id).classList.remove("hidden");
}
