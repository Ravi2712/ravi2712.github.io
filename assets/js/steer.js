// Homepage "steer me" dial (_data/steering.yml) and the field of arrows around the photo.
(function () {
  var box = document.querySelector(".steer");
  var canvas = document.querySelector(".portrait canvas");
  if (!box || !canvas) return;

  var stops = JSON.parse(document.getElementById("steer-data").textContent);
  var input = box.querySelector("input");
  var reset = box.querySelector(".steer__reset");
  var note = box.querySelector(".steer__note");
  var steered = document.querySelector(".steered");
  var hello = steered.querySelector("h1");
  var lead = steered.querySelector("p");
  var defaultNote = note.textContent;
  var still = matchMedia("(prefers-reduced-motion: reduce)");
  var strength = 0;

  function show(stop) {
    hello.textContent = stop.hello;
    lead.textContent = stop.lead;
    steered.style.setProperty("--weight", stop.weight);
    steered.style.setProperty("--casual", stop.casual);
  }
  function stopFor(value) {
    return stops.find(function (s) { return s.value === value; });
  }
  function steer(value) {
    var stop = stopFor(value);
    strength = value;
    show(stop);
    note.textContent = stop.note || defaultNote;
    box.dataset.sign = Math.sign(value);
    reset.hidden = value === 0;
    input.setAttribute("aria-valuetext", (value > 0 ? "+" : "") + value + " extraversion");
    wake();
  }
  input.addEventListener("input", function () { steer(Number(input.value)); });
  // Announce changes only once someone uses the dial, not while heights are measured on load.
  input.addEventListener("focus", function () { steered.setAttribute("aria-live", "polite"); });
  reset.addEventListener("click", function () { input.value = 0; steer(0); input.focus(); });

  // Reserve room for the tallest introduction so the page never jumps while steering.
  function reserveHeight() {
    steered.classList.add("is-measuring"); // transitions would report mid-animation heights
    steered.style.minHeight = "";
    var tallest = 0;
    stops.forEach(function (s) { show(s); tallest = Math.max(tallest, steered.offsetHeight); });
    steered.style.minHeight = tallest + "px";
    show(stopFor(strength));
    steered.offsetHeight; // apply the final state before transitions come back
    steered.classList.remove("is-measuring");
  }

  // The field: arrows drift with a gentle flow, turn toward you when extraverted, away when introverted.
  var ctx = canvas.getContext("2d");
  var CELL = 27;
  var arrows = [], width = 0, height = 0, pointer = null, frame = 0, colors = {};

  function readColors() {
    ["field", "pos", "neg"].forEach(function (name) {
      canvas.style.color = "var(--" + name + ")";
      colors[name] = getComputedStyle(canvas).color;
    });
    canvas.style.color = "";
  }
  function layout() {
    var ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    arrows = [];
    for (var y = CELL / 2; y < height; y += CELL) {
      for (var x = CELL / 2; x < width; x += CELL) {
        var turn = Math.random() * Math.PI * 2;
        arrows.push({ x: x, y: y, vx: Math.cos(turn), vy: Math.sin(turn), chance: Math.random(), odd: turn });
      }
    }
  }
  function draw() {
    frame = 0;
    var s = strength / 3;
    var focus = pointer || { x: width / 2, y: height / 2 };
    var ease = still.matches ? 1 : 0.09;
    var moving = false;
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    arrows.forEach(function (a) {
      var flow = 0.5 + Math.sin(a.x * 0.011) * 0.7 + Math.cos(a.y * 0.013) * 0.7;
      var dx = focus.x - a.x, dy = focus.y - a.y;
      var far = Math.hypot(dx, dy) || 1;
      var pull = strength ? 0.35 + Math.abs(s) * 0.6 : (pointer ? 0.75 * Math.exp(-far / 90) : 0);
      var sign = strength < 0 ? -1 : 1;
      if (strength === 3) { flow = a.odd; pull = 0.15; }
      var tx = Math.cos(flow) * (1 - pull) + sign * dx / far * pull;
      var ty = Math.sin(flow) * (1 - pull) + sign * dy / far * pull;
      a.vx += (tx - a.vx) * ease;
      a.vy += (ty - a.vy) * ease;
      if (Math.abs(tx - a.vx) + Math.abs(ty - a.vy) > 0.01) moving = true;

      var angle = Math.atan2(a.vy, a.vx);
      var half = CELL * (strength === -3 ? 0.02 : 0.29 + s * 0.11);
      var cos = Math.cos(angle), sin = Math.sin(angle);
      var tipX = a.x + cos * half, tipY = a.y + sin * half;
      ctx.strokeStyle = a.chance < Math.abs(s) ? colors[strength > 0 ? "pos" : "neg"] : colors.field;
      ctx.beginPath();
      ctx.moveTo(a.x - cos * half, a.y - sin * half);
      ctx.lineTo(tipX, tipY);
      if (half > 2) {
        ctx.moveTo(tipX + Math.cos(angle + 2.5) * 5, tipY + Math.sin(angle + 2.5) * 5);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(tipX + Math.cos(angle - 2.5) * 5, tipY + Math.sin(angle - 2.5) * 5);
      }
      ctx.stroke();
    });
    if (moving) wake();
  }
  // Draws only while something is changing, so an idle page uses no battery.
  function wake() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  window.addEventListener("pointermove", function (e) {
    var r = canvas.getBoundingClientRect();
    if (r.bottom < 0) return;
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    wake();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", function () { pointer = null; wake(); });
  canvas.parentElement.addEventListener("click", function () {
    arrows.forEach(function (a) { a.vx = Math.random() * 2 - 1; a.vy = Math.random() * 2 - 1; });
    wake();
  });
  window.addEventListener("themechange", function () { readColors(); wake(); });

  var lastWidth = 0;
  new ResizeObserver(function () { layout(); wake(); }).observe(canvas);
  new ResizeObserver(function () {
    if (steered.offsetWidth === lastWidth) return;
    lastWidth = steered.offsetWidth;
    reserveHeight();
  }).observe(steered);
  document.fonts.ready.then(reserveHeight);

  readColors();
  input.value = 0; // browsers restore slider positions on reload
  steer(0);
})();
