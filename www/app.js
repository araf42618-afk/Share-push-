
// Change visible screen
function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.add("hidden");
  });

  document.getElementById(screenId).classList.remove("hidden");
}

// Home buttons
document.getElementById("hostBtn").onclick = () => {
  showScreen("lobbyScreen");
  hostGame();
};

document.getElementById("joinBtn").onclick = () => {
  showScreen("joinScreen");
};

// Back buttons
document.querySelectorAll("[data-screen]").forEach(button => {
  button.onclick = () => {
    showScreen(button.dataset.screen);
  };
});

// Join button
document.getElementById("connectBtn").onclick = () => {
  const ip = document.getElementById("hostIP").value.trim();
  const name = document.getElementById("playerName").value.trim();

  if (!ip || !name) {
    alert("Enter host IP and your name");
    return;
  }

  connectToHost(ip, name);
};

// Start game
document.getElementById("startBtn").onclick = () => {
  startGame();
};

// Match button
document.getElementById("matchBtn").onclick = () => {
  claimMatch();
};

// Red ball
document.getElementById("redBall").onclick = () => {
  sendReaction();
};

// Continue button
document.getElementById("continueBtn").onclick = () => {
  requestNextRound();
};
