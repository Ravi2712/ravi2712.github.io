// Topic filter buttons for _includes/pub-list.html.
// data-pub-filter values: "all" or a topic key.
(function () {
  document.querySelectorAll(".pubs").forEach(function (root) {
    if (root.dataset.pubReady) return;
    root.dataset.pubReady = "true";

    var rows = Array.prototype.slice.call(root.querySelectorAll(".pub-row"));
    var buttons = root.querySelectorAll(".pub-filter");

    function apply(filter) {
      rows.forEach(function (row) {
        row.hidden = filter !== "all" &&
          row.dataset.topics.split(" ").indexOf(filter) === -1;
      });
      buttons.forEach(function (b) {
        b.classList.toggle("is-active", b.dataset.pubFilter === filter);
      });
    }

    // Covers both the filter bar and the clickable topic tags on each paper.
    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-pub-filter]");
      if (btn) apply(btn.dataset.pubFilter);
    });

    apply(root.dataset.pubDefault);
  });
})();
