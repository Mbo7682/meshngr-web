(function () {
  // Live "How it works" map: MapLibre GL JS + PMTiles, same engine and dark navy
  // style as the Meshngr app (src/map/style.ts). The old rendered picture stays
  // underneath as the poster and as the fallback when WebGL or the libraries fail.
  var STYLE_EN = {
 "version": 8,
 "name": "Meshngr",
 "glyphs": "/assets/map-glyphs/{fontstack}/{range}.pbf",
 "sources": {
  "protomaps": {
   "type": "vector",
   "url": "pmtiles:///assets/map-kolding-odense-area.pmtiles",
   "maxzoom": 15,
   "attribution": "(c) OpenStreetMap contributors"
  }
 },
 "layers": [
  {
   "id": "background",
   "type": "background",
   "paint": {
    "background-color": "#0D1930"
   }
  },
  {
   "id": "earth",
   "type": "fill",
   "source": "protomaps",
   "source-layer": "earth",
   "paint": {
    "fill-color": "#152544"
   }
  },
  {
   "id": "landuse",
   "type": "fill",
   "source": "protomaps",
   "source-layer": "landuse",
   "paint": {
    "fill-color": "#192C4F",
    "fill-opacity": 0.55
   }
  },
  {
   "id": "water",
   "type": "fill",
   "source": "protomaps",
   "source-layer": "water",
   "paint": {
    "fill-color": "#0A1428"
   }
  },
  {
   "id": "buildings",
   "type": "fill",
   "source": "protomaps",
   "source-layer": "buildings",
   "paint": {
    "fill-color": "#263D69",
    "fill-opacity": 0.5
   }
  },
  {
   "id": "roads-casing",
   "type": "line",
   "source": "protomaps",
   "source-layer": "roads",
   "layout": {
    "line-cap": "round",
    "line-join": "round"
   },
   "paint": {
    "line-color": "#0D1930",
    "line-width": [
     "interpolate",
     [
      "linear"
     ],
     [
      "zoom"
     ],
     8,
     1,
     14,
     5,
     16,
     7.5,
     18,
     11
    ]
   }
  },
  {
   "id": "roads",
   "type": "line",
   "source": "protomaps",
   "source-layer": "roads",
   "layout": {
    "line-cap": "round",
    "line-join": "round"
   },
   "paint": {
    "line-color": [
     "match",
     [
      "get",
      "kind"
     ],
     "path",
     "#6B7E9E",
     "#526585"
    ],
    "line-width": [
     "interpolate",
     [
      "linear"
     ],
     [
      "zoom"
     ],
     8,
     0.4,
     14,
     2.4,
     16,
     4.2,
     18,
     6.8
    ]
   }
  },
  {
   "id": "boundaries",
   "type": "line",
   "source": "protomaps",
   "source-layer": "boundaries",
   "paint": {
    "line-color": "#263D69",
    "line-width": 0.6,
    "line-dasharray": [
     2,
     2
    ]
   }
  },
  {
   "id": "places",
   "type": "symbol",
   "source": "protomaps",
   "source-layer": "places",
   "layout": {
    "text-field": [
     "coalesce",
     [
      "get",
      "name:en"
     ],
     [
      "get",
      "name:da"
     ],
     [
      "get",
      "name"
     ]
    ],
    "text-font": [
     "IBMPlexSans-Regular"
    ],
    "text-size": [
     "interpolate",
     [
      "linear"
     ],
     [
      "zoom"
     ],
     6,
     11,
     12,
     16
    ],
    "text-max-width": 8
   },
   "paint": {
    "text-color": "#FAF3E0",
    "text-halo-color": "#0D1930",
    "text-halo-width": 1.2
   }
  },
  {
   "id": "roads-label-major",
   "type": "symbol",
   "source": "protomaps",
   "source-layer": "roads",
   "minzoom": 11,
   "filter": [
    "in",
    [
     "get",
     "kind"
    ],
    [
     "literal",
     [
      "highway",
      "major_road",
      "medium_road"
     ]
    ]
   ],
   "layout": {
    "text-field": [
     "coalesce",
     [
      "get",
      "name:en"
     ],
     [
      "get",
      "name:da"
     ],
     [
      "get",
      "name"
     ]
    ],
    "text-font": [
     "IBMPlexSans-Regular"
    ],
    "symbol-placement": "line",
    "text-size": [
     "interpolate",
     [
      "linear"
     ],
     [
      "zoom"
     ],
     11,
     10.5,
     15,
     13
    ],
    "text-max-angle": 30
   },
   "paint": {
    "text-color": "#FAF3E0",
    "text-halo-color": "#0D1930",
    "text-halo-width": 1.4
   }
  },
  {
   "id": "roads-label-minor",
   "type": "symbol",
   "source": "protomaps",
   "source-layer": "roads",
   "minzoom": 13,
   "filter": [
    "in",
    [
     "get",
     "kind"
    ],
    [
     "literal",
     [
      "minor_road",
      "other",
      "path",
      "residential",
      "service",
      "pedestrian",
      "footway",
      "cycleway"
     ]
    ]
   ],
   "layout": {
    "text-field": [
     "coalesce",
     [
      "get",
      "name:en"
     ],
     [
      "get",
      "name:da"
     ],
     [
      "get",
      "name"
     ]
    ],
    "text-font": [
     "IBMPlexSans-Regular"
    ],
    "symbol-placement": "line",
    "text-size": [
     "interpolate",
     [
      "linear"
     ],
     [
      "zoom"
     ],
     14,
     10.5,
     16,
     12.5
    ],
    "text-max-angle": 30
   },
   "paint": {
    "text-color": "#C5D0E3",
    "text-halo-color": "#0D1930",
    "text-halo-width": 1.2
   }
  },
  {
   "id": "roads-label",
   "type": "symbol",
   "source": "protomaps",
   "source-layer": "roads",
   "minzoom": 14,
   "filter": [
    "!",
    [
     "has",
     "kind"
    ]
   ],
   "layout": {
    "text-field": [
     "coalesce",
     [
      "get",
      "name:en"
     ],
     [
      "get",
      "name:da"
     ],
     [
      "get",
      "name"
     ]
    ],
    "text-font": [
     "IBMPlexSans-Regular"
    ],
    "symbol-placement": "line",
    "text-size": 11
   },
   "paint": {
    "text-color": "#C5D0E3",
    "text-halo-color": "#0D1930",
    "text-halo-width": 1.2
   }
  },
  {
   "id": "house-numbers",
   "type": "symbol",
   "source": "protomaps",
   "source-layer": "buildings",
   "minzoom": 16,
   "filter": [
    "has",
    "addr:housenumber"
   ],
   "layout": {
    "text-field": [
     "get",
     "addr:housenumber"
    ],
    "text-font": [
     "IBMPlexSans-Regular"
    ],
    "text-size": 10
   },
   "paint": {
    "text-color": "#9FB0CC",
    "text-halo-color": "#0D1930",
    "text-halo-width": 1
   }
  }
 ]
};
  var STYLE_DA = {
 "version": 8,
 "name": "Meshngr",
 "glyphs": "/assets/map-glyphs/{fontstack}/{range}.pbf",
 "sources": {
  "protomaps": {
   "type": "vector",
   "url": "pmtiles:///assets/map-kolding-odense-area.pmtiles",
   "maxzoom": 15,
   "attribution": "(c) OpenStreetMap contributors"
  }
 },
 "layers": [
  {
   "id": "background",
   "type": "background",
   "paint": {
    "background-color": "#0D1930"
   }
  },
  {
   "id": "earth",
   "type": "fill",
   "source": "protomaps",
   "source-layer": "earth",
   "paint": {
    "fill-color": "#152544"
   }
  },
  {
   "id": "landuse",
   "type": "fill",
   "source": "protomaps",
   "source-layer": "landuse",
   "paint": {
    "fill-color": "#192C4F",
    "fill-opacity": 0.55
   }
  },
  {
   "id": "water",
   "type": "fill",
   "source": "protomaps",
   "source-layer": "water",
   "paint": {
    "fill-color": "#0A1428"
   }
  },
  {
   "id": "buildings",
   "type": "fill",
   "source": "protomaps",
   "source-layer": "buildings",
   "paint": {
    "fill-color": "#263D69",
    "fill-opacity": 0.5
   }
  },
  {
   "id": "roads-casing",
   "type": "line",
   "source": "protomaps",
   "source-layer": "roads",
   "layout": {
    "line-cap": "round",
    "line-join": "round"
   },
   "paint": {
    "line-color": "#0D1930",
    "line-width": [
     "interpolate",
     [
      "linear"
     ],
     [
      "zoom"
     ],
     8,
     1,
     14,
     5,
     16,
     7.5,
     18,
     11
    ]
   }
  },
  {
   "id": "roads",
   "type": "line",
   "source": "protomaps",
   "source-layer": "roads",
   "layout": {
    "line-cap": "round",
    "line-join": "round"
   },
   "paint": {
    "line-color": [
     "match",
     [
      "get",
      "kind"
     ],
     "path",
     "#6B7E9E",
     "#526585"
    ],
    "line-width": [
     "interpolate",
     [
      "linear"
     ],
     [
      "zoom"
     ],
     8,
     0.4,
     14,
     2.4,
     16,
     4.2,
     18,
     6.8
    ]
   }
  },
  {
   "id": "boundaries",
   "type": "line",
   "source": "protomaps",
   "source-layer": "boundaries",
   "paint": {
    "line-color": "#263D69",
    "line-width": 0.6,
    "line-dasharray": [
     2,
     2
    ]
   }
  },
  {
   "id": "places",
   "type": "symbol",
   "source": "protomaps",
   "source-layer": "places",
   "layout": {
    "text-field": [
     "coalesce",
     [
      "get",
      "name:da"
     ],
     [
      "get",
      "name:en"
     ],
     [
      "get",
      "name"
     ]
    ],
    "text-font": [
     "IBMPlexSans-Regular"
    ],
    "text-size": [
     "interpolate",
     [
      "linear"
     ],
     [
      "zoom"
     ],
     6,
     11,
     12,
     16
    ],
    "text-max-width": 8
   },
   "paint": {
    "text-color": "#FAF3E0",
    "text-halo-color": "#0D1930",
    "text-halo-width": 1.2
   }
  },
  {
   "id": "roads-label-major",
   "type": "symbol",
   "source": "protomaps",
   "source-layer": "roads",
   "minzoom": 11,
   "filter": [
    "in",
    [
     "get",
     "kind"
    ],
    [
     "literal",
     [
      "highway",
      "major_road",
      "medium_road"
     ]
    ]
   ],
   "layout": {
    "text-field": [
     "coalesce",
     [
      "get",
      "name:da"
     ],
     [
      "get",
      "name:en"
     ],
     [
      "get",
      "name"
     ]
    ],
    "text-font": [
     "IBMPlexSans-Regular"
    ],
    "symbol-placement": "line",
    "text-size": [
     "interpolate",
     [
      "linear"
     ],
     [
      "zoom"
     ],
     11,
     10.5,
     15,
     13
    ],
    "text-max-angle": 30
   },
   "paint": {
    "text-color": "#FAF3E0",
    "text-halo-color": "#0D1930",
    "text-halo-width": 1.4
   }
  },
  {
   "id": "roads-label-minor",
   "type": "symbol",
   "source": "protomaps",
   "source-layer": "roads",
   "minzoom": 13,
   "filter": [
    "in",
    [
     "get",
     "kind"
    ],
    [
     "literal",
     [
      "minor_road",
      "other",
      "path",
      "residential",
      "service",
      "pedestrian",
      "footway",
      "cycleway"
     ]
    ]
   ],
   "layout": {
    "text-field": [
     "coalesce",
     [
      "get",
      "name:da"
     ],
     [
      "get",
      "name:en"
     ],
     [
      "get",
      "name"
     ]
    ],
    "text-font": [
     "IBMPlexSans-Regular"
    ],
    "symbol-placement": "line",
    "text-size": [
     "interpolate",
     [
      "linear"
     ],
     [
      "zoom"
     ],
     14,
     10.5,
     16,
     12.5
    ],
    "text-max-angle": 30
   },
   "paint": {
    "text-color": "#C5D0E3",
    "text-halo-color": "#0D1930",
    "text-halo-width": 1.2
   }
  },
  {
   "id": "roads-label",
   "type": "symbol",
   "source": "protomaps",
   "source-layer": "roads",
   "minzoom": 14,
   "filter": [
    "!",
    [
     "has",
     "kind"
    ]
   ],
   "layout": {
    "text-field": [
     "coalesce",
     [
      "get",
      "name:da"
     ],
     [
      "get",
      "name:en"
     ],
     [
      "get",
      "name"
     ]
    ],
    "text-font": [
     "IBMPlexSans-Regular"
    ],
    "symbol-placement": "line",
    "text-size": 11
   },
   "paint": {
    "text-color": "#C5D0E3",
    "text-halo-color": "#0D1930",
    "text-halo-width": 1.2
   }
  },
  {
   "id": "house-numbers",
   "type": "symbol",
   "source": "protomaps",
   "source-layer": "buildings",
   "minzoom": 16,
   "filter": [
    "has",
    "addr:housenumber"
   ],
   "layout": {
    "text-field": [
     "get",
     "addr:housenumber"
    ],
    "text-font": [
     "IBMPlexSans-Regular"
    ],
    "text-size": 10
   },
   "paint": {
    "text-color": "#9FB0CC",
    "text-halo-color": "#0D1930",
    "text-halo-width": 1
   }
  }
 ]
};
  var V = '20261215i';
  var PMTILES_URL = '/assets/kolding-odense-area.pmtiles';
  var EXTRACT_BOUNDS = [[9.05, 55.02], [10.82, 55.90]];

  // Real coordinates used to render the old picture (scripts/render-kolding-odense-map.cjs).
  var P = {
    idle1: [9.64, 55.65],    // Vejle
    idle2: [9.91, 55.28],    // Assens
    idle3: [10.095, 55.565], // Bogense
    nearby: [9.508, 55.498], // Kolding E
    you: [9.4722, 55.4904],  // Kolding
    h1: [9.665, 55.552],     // Fredericia
    h2: [9.748, 55.508],     // Middelfart
    h3: [9.948, 55.432],     // Ejby
    h4: [10.135, 55.388],    // Vissenbjerg
    mum: [10.4024, 55.4038], // Odense
  };
  // Framing of the old picture's final frame.
  var FRAME_LON = [9.3421, 10.5179];
  var FRAME_LAT_WIDE = [55.272, 55.6471];  // desktop 16:9 card
  var FRAME_LAT_TALL = [55.1252, 55.7919]; // mobile 1:1 card

  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-live-map]'));
  if (!cards.length) return;

  function webglOk() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = resolve; s.onerror = function () { reject(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function loadCss(href) {
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href;
    document.head.appendChild(l);
  }

  var libsPromise = null;
  function loadLibs() {
    if (!libsPromise) {
      loadCss('/assets/vendor/maplibre-gl.css?v=' + V);
      libsPromise = Promise.all([
        loadScript('/assets/vendor/maplibre-gl.js?v=' + V),
        loadScript('/assets/vendor/pmtiles.js?v=' + V),
      ]).then(function () {
        var protocol = new pmtiles.Protocol();
        maplibregl.addProtocol('pmtiles', protocol.tile);
      });
    }
    return libsPromise;
  }

  function isWide() { return window.matchMedia('(min-width: 760px)').matches; }

  function frameBounds() {
    var lat = isWide() ? FRAME_LAT_WIDE : FRAME_LAT_TALL;
    return [[FRAME_LON[0], lat[0]], [FRAME_LON[1], lat[1]]];
  }

  function setupCard(card) {
    var da = document.documentElement.lang === 'da';
    var container = card.querySelector('[data-live-map-canvas]');
    var posterSvg = card.querySelector('.hop-poster svg.hop-svg');
    if (!container || !posterSvg) return;
    if (!webglOk()) { card.classList.add('live-map-failed'); return; }

    loadLibs().then(function () {
      var style = JSON.parse(JSON.stringify(da ? STYLE_DA : STYLE_EN));
      style.sources.protomaps.url = 'pmtiles://' + location.origin + PMTILES_URL;
      style.sources.protomaps.maxzoom = 12;
      style.sources.protomaps.attribution = '© OpenStreetMap contributors';

      // Static opening view: one fixed centre/zoom per breakpoint and card width,
      // computed once before the map exists and set through the initial options,
      // so the map never moves on load.
      function isWide() { return window.matchMedia('(min-width: 760px)').matches; }
      function frameBounds() {
        var lat = isWide() ? FRAME_LAT_WIDE : FRAME_LAT_TALL;
        return [[FRAME_LON[0], lat[0]], [FRAME_LON[1], lat[1]]];
      }
      function mercY(lat) { return (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2; }
      function computeHome() {
        var w = card.clientWidth - 2; // inside the 1px border
        var size = isWide() ? { w: w, h: w * 9 / 16 } : { w: w, h: w };
        var fb = frameBounds();
        var fx = (fb[1][0] - fb[0][0]) / 360;
        var fy = mercY(fb[0][1]) - mercY(fb[1][1]);
        var zoom = Math.min(Math.log2(size.w / (512 * fx)), Math.log2(size.h / (512 * fy)));
        var lng = (fb[0][0] + fb[1][0]) / 2;
        var my = (mercY(fb[0][1]) + mercY(fb[1][1])) / 2;
        var lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180 / Math.PI;
        return { center: [lng, lat], zoom: zoom, w: w };
      }
      var home = computeHome();
      var initialCam = home;

      var map;
      try {
        map = new maplibregl.Map({
          container: container,
          style: style,
          center: initialCam.center,
          zoom: initialCam.zoom,
          maxBounds: EXTRACT_BOUNDS,
          maxZoom: 15,
          cooperativeGestures: true,
          locale: da ? {
            'CooperativeGesturesHandler.WindowsHelpText': 'Brug Ctrl + scroll for at zoome på kortet',
            'CooperativeGesturesHandler.MacHelpText': 'Brug ⌘ + scroll for at zoome på kortet',
            'CooperativeGesturesHandler.MobileHelpText': 'Brug to fingre til at flytte kortet',
          } : undefined,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          rollEnabled: false,
          touchPitch: false,
          fadeDuration: 150,
        });
      } catch (e) {
        card.classList.add('live-map-failed');
        return;
      }
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();

      map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'top-left');
      map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: null }), 'bottom-left');

      var reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'live-map-reset';
      reset.textContent = da ? 'Nulstil visning' : 'Reset view';
      reset.hidden = true;
      reset.addEventListener('click', function () {
        map.stop();
        map.jumpTo({ center: home.center, zoom: home.zoom, bearing: 0, pitch: 0 });
        atHome = true;
        reset.hidden = true;
      });
      card.appendChild(reset);

      var atHome = true;
      map.setMinZoom(home.zoom);

      map.on('moveend', function () {
        var c = map.getCenter();
        var moved = Math.abs(map.getZoom() - home.zoom) > 0.01 ||
          Math.abs(c.lng - home.center[0]) > 1e-4 || Math.abs(c.lat - home.center[1]) > 1e-4;
        atHome = !moved;
        reset.hidden = atHome;
      });

      // Only a real width change (rotation, window resize) recomputes the static view.
      var resizeTimer = null;
      function onContainerResize() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
          var next = computeHome();
          map.resize();
          if (Math.abs(next.w - home.w) < 1 && Math.abs(next.zoom - home.zoom) < 1e-6) return;
          home = next;
          map.setMinZoom(0);
          if (atHome) map.jumpTo({ center: home.center, zoom: home.zoom, bearing: 0, pitch: 0 });
          map.setMinZoom(home.zoom);
          updateMarkerScale();
        }, 80);
      }
      if ('ResizeObserver' in window) new ResizeObserver(onContainerResize).observe(card);
      else window.addEventListener('resize', onContainerResize);

      // ---- Overlays: MapLibre markers anchored at fixed lat/lon, route as GeoJSON ----
      var posterSvg = card.querySelector('.hop-poster svg.hop-svg');
      var NS = 'http://www.w3.org/2000/svg';
      var markers = [];

      function markerScale() { return 1.5 * (card.clientWidth - 2) / 1080; }
      function updateMarkerScale() {
        var k = markerScale();
        markers.forEach(function (m) { m.el.style.setProperty('--lm-k', k.toFixed(3)); });
        if (map.getLayer('route-1')) {
          for (var i = 1; i <= 5; i++) {
            map.setPaintProperty('route-' + i, 'line-width', 3.6 * k);
          }
        }
      }

      function addMarker(lngLat, content, cls, anchorPx) {
        var el = document.createElement('div');
        el.className = 'lm-marker ' + (cls || '');
        var inner = document.createElement('div');
        inner.className = 'lm-marker-inner';
        if (typeof content === 'string') inner.innerHTML = content;
        else inner.appendChild(content);
        el.appendChild(inner);
        var mk = new maplibregl.Marker({ element: el, anchor: 'center', offset: anchorPx || [0, 0], pitchAlignment: 'viewport', rotationAlignment: 'viewport' })
          .setLngLat(lngLat)
          .addTo(map);
        markers.push({ el: el, marker: mk, lngLat: lngLat });
        return el;
      }

      // Copy artwork pieces out of the (hidden) poster SVG so both languages keep their labels.
      function svgWrap(node, vb, w, h) {
        var svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', vb);
        svg.setAttribute('width', w);
        svg.setAttribute('height', h);
        svg.setAttribute('class', 'lm-art');
        svg.appendChild(node.cloneNode(true));
        return svg;
      }
      function centredArt(node, half) {
        // node is drawn around (0,0) in poster units; centre it in a box.
        var g = document.createElementNS(NS, 'g');
        g.setAttribute('transform', 'translate(' + half + ',' + half + ')');
        var copy = node.cloneNode(true);
        copy.removeAttribute('transform');
        // Presentation attributes inherited from wrapper groups in the poster.
        var anc = node.parentNode;
        while (anc && anc.nodeType === 1 && anc.tagName.toLowerCase() !== 'svg') {
          ['fill', 'font-size', 'font-weight', 'text-anchor'].forEach(function (a) {
            if (anc.hasAttribute(a) && !copy.hasAttribute(a)) copy.setAttribute(a, anc.getAttribute(a));
          });
          anc = anc.parentNode;
        } // drop the poster's pixel placement; the marker anchors at lat/lon
        g.appendChild(copy);
        return svgWrap(g, '0 0 ' + half * 2 + ' ' + half * 2, half * 2, half * 2);
      }

      var posterIdle = posterSvg.querySelectorAll('.hop-idle-helper');
      var idleKeys = ['idle1', 'idle2', 'idle3'];
      for (var ii = 0; ii < posterIdle.length && ii < idleKeys.length; ii++) {
        var idleArt = posterIdle[ii].cloneNode(true);
        idleArt.removeAttribute('x'); idleArt.removeAttribute('y');
        idleArt.setAttribute('width', '32'); idleArt.setAttribute('height', '32');
        idleArt.setAttribute('class', 'lm-art');
        var wrap = document.createElement('div');
        wrap.className = 'lm-idle';
        wrap.appendChild(idleArt);
        addMarker(P[idleKeys[ii]], wrap, 'lm-marker-idle');
      }

      // Positioned groups in the poster, in document order: Nearby, You, Helper 1..4, Mum
      var posterGroups = Array.prototype.slice.call(posterSvg.querySelectorAll('g[transform]')).filter(function (g) {
        return /^translate\(/.test(g.getAttribute('transform') || '') && !g.closest('svg.hop-idle-helper') && !g.classList.contains('hop-dist');
      });
      var groupKeys = ['nearby', 'you', 'h1', 'h2', 'h3', 'h4', 'mum'];
      posterGroups.forEach(function (g, idx) {
        var key = groupKeys[idx];
        if (!key) return;
        var art = centredArt(g, 60);
        var cls = 'lm-marker-pin';
        if (g.classList.contains('hop-node-reveal')) {
          cls += ' hop-node-reveal ' + (g.getAttribute('class').match(/hop-node-\d/) || [''])[0];
        }
        if (key === 'nearby') cls += ' lm-marker-nearby';
        addMarker(P[key], art, cls);
      });

      // km pills anchored at the geographic midpoint of each hop.
      var posterDists = posterSvg.querySelectorAll('.hop-dist');
      var segKeys = [['you', 'h1'], ['h1', 'h2'], ['h2', 'h3'], ['h3', 'h4'], ['h4', 'mum']];
      function midpoint(a, b) { return [(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2]; }
      Array.prototype.forEach.call(posterDists, function (d, idx) {
        var art = centredArt(d, 40);
        var pa = map.project(P[segKeys[idx][0]]), pb = map.project(P[segKeys[idx][1]]);
        var ddx = pb.x - pa.x, ddy = pb.y - pa.y, dlen = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        var pnx = ddy / dlen, pny = -ddx / dlen;
        if (pny > 0) { pnx = -pnx; pny = -pny; }
        var poff = [30, 25, 17, 15, 16][idx] * markerScale() / 1.5;
        addMarker(midpoint(segKeys[idx][0], segKeys[idx][1]), art, 'hop-dist lm-marker-dist ' + (d.getAttribute('class').match(/hop-dist-\d/) || [''])[0], [pnx * poff, pny * poff]);
      });
      updateMarkerScale();

      // Route: one GeoJSON line per hop, dashed orange, drawn in hop by hop.
      var routeReady = false;
      var routeProgress = [1, 1, 1, 1, 1];
      var animateRoute = card.classList.contains('is-playing') ||
        (!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) && 'IntersectionObserver' in window);
      function segData(i, t) {
        var a = P[segKeys[i][0]], b = P[segKeys[i][1]];
        var end = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        return { type: 'Feature', geometry: { type: 'LineString', coordinates: t <= 0 ? [a, a] : [a, end] }, properties: {} };
      }
      function setupRoute() {
        if (routeReady || !map.isStyleLoaded()) return;
        var k = markerScale();
        for (var i = 0; i < 5; i++) {
          map.addSource('route-' + (i + 1), { type: 'geojson', data: segData(i, animateRoute ? 0 : 1) });
          map.addLayer({
            id: 'route-' + (i + 1),
            type: 'line',
            source: 'route-' + (i + 1),
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#FF7A1A',
              'line-width': 3.6 * k,
              'line-dasharray': [2.5, 1.95],
              'line-opacity': animateRoute ? 0 : 1,
            },
          });
        }
        routeReady = true;
        if (animateRoute) startRouteWhenPlaying();
      }
      map.on('style.load', setupRoute);
      map.on('load', setupRoute);
      setupRoute();

      // Same timing as the old story (7.5 s): hop windows as fractions of the timeline.
      var SEG_WINDOWS = [[0.14, 0.28], [0.28, 0.44], [0.44, 0.60], [0.60, 0.74], [0.74, 0.88]];
      var routeStarted = false;
      function startRouteWhenPlaying() {
        if (routeStarted) return;
        if (!card.classList.contains('is-playing')) {
          setTimeout(startRouteWhenPlaying, 100);
          return;
        }
        routeStarted = true;
        var t0 = performance.now();
        function frame(now) {
          var t = Math.min(1, (now - t0) / 7500);
          for (var i = 0; i < 5; i++) {
            var w0 = SEG_WINDOWS[i][0], w1 = SEG_WINDOWS[i][1];
            var p = Math.max(0, Math.min(1, (t - w0) / (w1 - w0)));
            var eased = 1 - Math.pow(1 - p, 2);
            var src = map.getSource('route-' + (i + 1));
            if (src) src.setData(segData(i, eased));
            map.setPaintProperty('route-' + (i + 1), 'line-opacity', p <= 0 ? 0 : 1);
          }
          if (t < 1) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }
      card._liveMarkers = markers;

      var shown = false;
      function showLive() {
        if (shown) return;
        shown = true;
        card.classList.add('live-map-ready');
        container.removeAttribute('aria-hidden');
        container.setAttribute('role', 'region');
        container.setAttribute('aria-label', da ? 'Interaktivt kort over ruten fra Kolding til Odense' : 'Interactive map of the route from Kolding to Odense');
      }
      map.once('idle', showLive);
      map.on('error', function (e) {
        // Tile/glyph errors keep the map usable; only fail before first paint.
        if (!shown && e && e.error && /webgl/i.test(String(e.error.message || ''))) {
          card.classList.add('live-map-failed');
        }
      });
      setTimeout(function () { if (!shown && map.loaded()) showLive(); }, 15000);
      card._liveMap = map;
    }).catch(function () {
      card.classList.add('live-map-failed');
    });
  }

  if (!('IntersectionObserver' in window)) {
    cards.forEach(setupCard);
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        io.unobserve(entry.target);
        setupCard(entry.target);
      }
    });
  }, { rootMargin: '600px 0px' });
  cards.forEach(function (c) { io.observe(c); });
})();
