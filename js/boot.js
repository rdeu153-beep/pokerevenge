window.PS_PAGES = !!document.querySelector('meta[name="ps-pages"]');
(function () {
  // El idioma lo elige locales.js (en el <head>).
  var copy = {
    es: ['Juego de supervivencia con Pokémon, gratis en el navegador y en el móvil.', 'Cargando…'],
    en: ['A Pokémon survival game, free in your browser and on mobile.', 'Loading…'],
    fr: ['Un jeu de survie Pokémon gratuit sur navigateur et mobile.', 'Chargement…'],
    it: ['Un gioco di sopravvivenza Pokémon gratuito su browser e cellulare.', 'Caricamento…'],
    'pt-BR': ['Um jogo de sobrevivência Pokémon grátis no navegador e no celular.', 'Carregando…'],
    'zh-Hans': ['免费的宝可梦生存游戏，可在浏览器和手机上游玩。', '加载中…'],
    'zh-Hant': ['免費的寶可夢生存遊戲，可在瀏覽器與手機上遊玩。', '載入中…']
  }[window.PS_LOCALES && window.PS_LOCALES.lang];
  if (!copy) return;
  var p = document.querySelectorAll('#boot p');
  p[0].textContent = copy[0]; p[1].textContent = copy[1];
})();

(function () {
  var connections = new Map();
  var warned = new WeakSet();
  var nextId = 0;
  var updating = false;
  var history = [];
  var statusEl;
  var peersEl;
  var routeEl;
  var rttEl;
  var peerListEl;
  var chart;
  var chartEmptyEl;
  var context;

  function getRtt(report) {
    var pair = null;
    report.forEach(function (item) {
      if (item.type === 'transport' && item.selectedCandidatePairId) {
        pair = report.get(item.selectedCandidatePairId) || pair;
      }
    });
    if (!pair) {
      report.forEach(function (item) {
        if (item.type === 'candidate-pair' && item.state === 'succeeded' &&
            (item.nominated === true || item.selected === true)) pair = item;
      });
    }
    if (!pair) return null;
    if (Number.isFinite(pair.currentRoundTripTime)) return Math.round(pair.currentRoundTripTime * 1000);
    return Number.isFinite(pair.totalRoundTripTime) && pair.responsesReceived > 0
      ? Math.round(pair.totalRoundTripTime / pair.responsesReceived * 1000)
      : null;
  }

  function drawChart() {
    if (!context || !chart) return;
    var width = Math.max(1, chart.clientWidth);
    var height = 180;
    var ratio = window.devicePixelRatio || 1;
    chart.width = Math.round(width * ratio);
    chart.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    var values = history.filter(function (value) { return value !== null; });
    chartEmptyEl.classList.toggle('hidden', values.length > 0);
    if (!values.length) return;

    var left = 42;
    var right = width - 10;
    var top = 14;
    var bottom = height - 26;
    var maxValue = Math.max(50, Math.ceil(Math.max.apply(null, values) / 50) * 50);
    context.font = '11px "Pixelify Sans", monospace';
    context.textBaseline = 'middle';
    for (var grid = 0; grid <= 4; grid++) {
      var y = top + (bottom - top) * grid / 4;
      context.beginPath();
      context.strokeStyle = 'rgba(255,255,255,0.16)';
      context.moveTo(left, y);
      context.lineTo(right, y);
      context.stroke();
      context.fillStyle = '#d9e5ff';
      context.textAlign = 'right';
      context.fillText(Math.round(maxValue * (4 - grid) / 4) + ' ms', left - 6, y);
    }
    context.beginPath();
    context.strokeStyle = '#50dfb1';
    context.lineWidth = 2;
    var plotted = 0;
    history.forEach(function (value, index) {
      if (value === null) return;
      var x = history.length <= 1 ? right : left + (right - left) * index / (history.length - 1);
      var y = bottom - Math.min(value, maxValue) / maxValue * (bottom - top);
      if (!plotted) context.moveTo(x, y);
      else context.lineTo(x, y);
      plotted++;
    });
    context.stroke();
    context.fillStyle = '#d9e5ff';
    context.textAlign = 'left';
    context.fillText('Hace ~2 min', left, height - 10);
    context.textAlign = 'right';
    context.fillText('Ahora', right, height - 10);
  }

  async function update() {
    if (!statusEl || document.getElementById('scr-lobby').classList.contains('hidden') || updating) return;
    updating = true;
    statusEl.textContent = 'Navegador: ' + (navigator.onLine ? 'en línea' : 'sin conexión');
    var statuses = Array.prototype.map.call(
      document.querySelectorAll('#lobby-members .conn'),
      function (el) { return el.textContent.trim(); }
    );
    var connected = statuses.filter(function (text) { return text.indexOf('Conectado') === 0; }).length;
    var direct = statuses.filter(function (text) { return text === 'Conectado'; }).length;
    var relayed = statuses.filter(function (text) {
      return text.indexOf('Conectado (por servidor)') === 0;
    }).length;
    var connecting = statuses.filter(function (text) { return text === 'Conectando…'; }).length;
    var failed = statuses.filter(function (text) {
      return text.indexOf('No se pudo conectar') === 0;
    }).length;
    peersEl.textContent = 'Enlaces de juego: ' + connected + ' conectados, ' +
      connecting + ' conectando, ' + failed + ' con error.';
    routeEl.textContent = 'Rutas conocidas: ' + direct + ' directas, ' + relayed +
      ' por servidor de retransmisión.';

    var measurements = [];
    var rows = [];
    var active = 0;
    try {
      for (var [pc, id] of connections) {
        if (pc.connectionState === 'closed') {
          connections.delete(pc);
          continue;
        }
        if (pc.connectionState === 'connected') active++;
        var rtt = null;
        try {
          rtt = getRtt(await pc.getStats());
        } catch (error) {
          if (pc.connectionState !== 'closed' && !warned.has(pc)) {
            warned.add(pc);
            console.warn('No se pudieron leer las estadísticas de una conexión entre pares.', error);
          }
        }
        rows.push({ id: id, state: pc.connectionState, rtt: rtt });
        if (rtt !== null) measurements.push(rtt);
      }
      rows.sort(function (a, b) { return a.id - b.id; });
      peerListEl.textContent = '';
      rows.forEach(function (peer) {
        var row = document.createElement('p');
        row.textContent = 'Enlace ' + peer.id + ': ' +
          (peer.rtt === null
            ? peer.state === 'connected' ? 'midiendo…' : 'conectando…'
            : peer.rtt + ' ms');
        peerListEl.appendChild(row);
      });
      if (measurements.length) {
        var average = Math.round(measurements.reduce(function (sum, value) {
          return sum + value;
        }, 0) / measurements.length);
        rttEl.textContent = 'Latencia media de la party (' + measurements.length +
          ' conexiones): ' + average + ' ms.';
        history.push(average);
      } else {
        rttEl.textContent = active
          ? 'Latencia de la party: midiendo…'
          : 'Latencia de la party: esperando conexiones.';
        history.push(null);
      }
      if (history.length > 60) history = history.slice(-60);
      drawChart();
    } finally {
      updating = false;
    }
  }

  var NativePeerConnection = window.RTCPeerConnection;
  if (typeof NativePeerConnection === 'function' && typeof Proxy === 'function') {
    window.RTCPeerConnection = new Proxy(NativePeerConnection, {
      construct: function (target, args, newTarget) {
        var pc = Reflect.construct(target, args, newTarget);
        connections.set(pc, ++nextId);
        pc.addEventListener('connectionstatechange', update);
        return pc;
      }
    });
  }

  function start() {
    statusEl = document.getElementById('lobby-net-status');
    peersEl = document.getElementById('lobby-net-peers');
    routeEl = document.getElementById('lobby-net-route');
    rttEl = document.getElementById('lobby-net-rtt');
    peerListEl = document.getElementById('lobby-net-peer-rtt');
    chart = document.getElementById('lobby-net-chart');
    chartEmptyEl = document.getElementById('lobby-net-chart-empty');
    context = chart && chart.getContext('2d');
    if (!statusEl || !peersEl || !routeEl || !rttEl || !peerListEl || !chartEmptyEl) return;
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    window.addEventListener('resize', drawChart);
    window.setInterval(update, 2000);
    update();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
