(function (global) {
  "use strict";
  function makeBridge(options) {
    var sdk = options.sdk;
    var active = Boolean(sdk && sdk.IN_PLAYABLES_ENV && sdk.game && sdk.system);
    var host = "__PlayablesPlatform";
    var instance = null, haltLoop = null, restartLoop = null;
    var desiredPause = false, isPaused = false, desiredAudio = true, lastAudio = null;
    var firstFrameSent = false, gameReadySent = false, gameReadyQueued = false, hasGameFrame = false;
    function send(method, value) {
      instance.SendMessage(host, method, value ? "1" : "0");
    }
    function applyHostState() {
      if (!instance || !haltLoop || !restartLoop) return;
      if (desiredAudio !== lastAudio) {
        send("ReceiveAudioEnabled", desiredAudio);
        lastAudio = desiredAudio;
      }
      if (desiredPause !== isPaused) {
        if (desiredPause) {
          options.setInputEnabled(false);
          send("ReceivePaused", true);
          haltLoop();
        } else {
          restartLoop();
          send("ReceivePaused", false);
          options.setInputEnabled(true);
        }
        isPaused = desiredPause;
      }
    }
    function maybeReady() {
      if (!instance || !haltLoop || !hasGameFrame || !firstFrameSent || desiredPause || isPaused || gameReadySent || gameReadyQueued) return;
      gameReadyQueued = true;
      options.showGame();
      options.afterPaint(function () {
        if (gameReadySent) return; if (desiredPause || isPaused) { gameReadyQueued = false; return; }
        gameReadySent = true;
        if (active) sdk.game.gameReady();
      });
    }
    if (active) {
      desiredAudio = Boolean(sdk.system.isAudioEnabled());
      sdk.system.onAudioEnabledChange(function (value) {
        desiredAudio = Boolean(value);
        applyHostState();
      });
      sdk.system.onPause(function () {
        desiredPause = true;
        applyHostState();
      });
      sdk.system.onResume(function () {
        desiredPause = false;
        applyHostState();
        maybeReady();
      });
    }
    options.afterPaint(function () {
      if (firstFrameSent) return;
      firstFrameSent = true;
      if (active) sdk.game.firstFrameReady();
      maybeReady();
    });
    return {
      registerLoop: function (pause, resume) {
        if (haltLoop) return;
        haltLoop = pause;
        restartLoop = resume;
        applyHostState();
        maybeReady();
      },
      attach: function (unityInstance) {
        if (instance) return;
        instance = unityInstance;
        applyHostState();
        maybeReady();
      },
      interactiveFrame: function () {
        hasGameFrame = true;
        maybeReady();
      }
    };
  }
  if (typeof module === "object" && module.exports) module.exports = makeBridge;
  else global.makePlayablesUnityBridge = makeBridge;
}(typeof globalThis !== "undefined" ? globalThis : this));
