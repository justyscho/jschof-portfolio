// Phone menu: the Menu button opens and closes the site links.
(function () {
    var button = document.querySelector('.nav-toggle');
    var header = document.querySelector('.site-header');
    if (!button || !header) return;
    function set(open) {
        header.classList.toggle('is-open', open);
        button.setAttribute('aria-expanded', String(open));
        button.textContent = open ? 'Close' : 'Menu';
    }
    button.addEventListener('click', function () {
        set(button.getAttribute('aria-expanded') !== 'true');
    });
    header.querySelectorAll('.site-nav a').forEach(function (link) {
        link.addEventListener('click', function () { set(false); });
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') set(false);
    });
})();
