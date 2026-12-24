/* morph-image — panneau Studio.
 *
 * Rendu dans le document, sans racine fantôme : le panneau hérite du thème et
 * des composants de l'application (`locaryn-card`, `locaryn-btn-*`,
 * `locaryn-gen-*`) au lieu de recopier un style qui vieillit à part. Une
 * racine fantôme isolait tout — le panneau sortait sans aucun style, et le
 * thème de l'application n'avait plus prise dessus.
 *
 * L'extension possède son moteur et ses modèles ; les modèles se choisissent
 * dans le catalogue de modèles de l'application, pas ici. */
(function () {
  "use strict";

  function bridge() {
    return window.locaryn || window.LocarynPluginAPI || null;
  }

  /** La mise en page du panneau, décidée sur des pixels mesurés.
   *
   *  Trois tentatives ont échoué avant celle-ci, pour la même raison : la
   *  déclaration était écrite avec `repeat(auto-fit, minmax(min(…), 1fr))`.
   *  Un moteur qui n'accepte pas cette forme jette la déclaration entière et
   *  retombe sur la feuille de l'application, qui possède déjà
   *  `.locaryn-gen-split` — d'où une colonne de réglages large de 380 px,
   *  exactement la valeur du socle, sur un écran où deux tenaient largement.
   *  Le reste du style inline s'appliquait pourtant : seule la piste tombait.
   *
   *  Plus aucune fonction CSS ici, donc, ni pourcentage dans une piste
   *  `auto-fit` : on mesure la largeur réelle et on écrit `1fr` ou `1fr 1fr`,
   *  que tous les moteurs comprennent. Les valeurs sont posées propriété par
   *  propriété — jamais par `setAttribute("style", …)` — pour que rien ne
   *  dépende de la façon dont l'hôte filtre les attributs. */
  /** Deux blocs par ligne demandent 500 px de colonne. La page ne se coupe
   *  donc en deux qu'à partir du double, plus l'écart : couper plus tôt
   *  rétrécissait la colonne sous ce seuil et renvoyait les blocs en file —
   *  l'écran devenait plus large et la mise en page moins bonne. */
  var CONTROLS_AT = 500;
  var SPLIT_GAP = 24;
  var SPLIT_AT = CONTROLS_AT * 2 + SPLIT_GAP;
  var ONE = "minmax(0,1fr)";
  var TWO = "minmax(0,1fr) minmax(0,1fr)";

  /** Écrire une propriété seulement si elle change : l'observateur qui appelle
   *  cette fonction réagit à toute mutation. */
  function put(element, property, value) {
    if (element.style[property] !== value) element.style[property] = value;
  }

  function styleSplit(split, twoColumns) {
    put(split, "display", "grid");
    put(split, "alignItems", "start");
    put(split, "gap", SPLIT_GAP + "px");
    put(split, "width", "100%");
    put(split, "maxWidth", "1680px");
    put(split, "marginLeft", "auto");
    put(split, "marginRight", "auto");
    put(split, "gridTemplateColumns", twoColumns ? TWO : ONE);
  }

  function styleControls(controls, twoColumns) {
    put(controls, "display", "grid");
    put(controls, "alignContent", "start");
    put(controls, "gap", "14px");
    put(controls, "minWidth", "0");
    put(controls, "gridTemplateColumns", twoColumns ? TWO : ONE);
  }

  function styleCanvas(canvas) {
    put(canvas, "display", "flex");
    put(canvas, "flexDirection", "column");
    put(canvas, "gap", "14px");
    put(canvas, "minWidth", "0");
  }

  /** La version du paquet, affichée dans le panneau. */
  var PANEL_VERSION = "3.2.0-beta.3";

  /** Les éléments qui perdent à être coupés en deux. Ceux des versions
   *  précédentes sont visés aussi : ce script sert à les rattraper. */
  var WIDE_SELECTOR = [
    ".locaryn-gen-wide",
    ".locaryn-gen-tabs",
    ".locaryn-gen-advanced-toggle",
    ".locaryn-gen-advanced-panel",
    ".locaryn-gen-error",
    ".locaryn-gen-generate-btn"
  ].join(",");

  /** Poser la disposition sur ce qui est à l'écran.
   *
   *  Deux mesures, dans cet ordre : la place dont dispose le panneau décide
   *  s'il se coupe en réglages et résultat ; la largeur que la colonne des
   *  réglages obtient ensuite décide si ses blocs se rangent par deux. La
   *  seconde dépend de la première, d'où la lecture entre les deux.
   *
   *  Ce rattrapage sert aussi quand l'hôte a déjà enregistré une version
   *  antérieure du panneau : un élément personnalisé ne se redéfinit pas,
   *  c'est l'ancienne classe qui rend, et seul ce passage lui donne la bonne
   *  disposition. */
  function stampLayout() {
    var panels = document.querySelectorAll("locaryn-image-panel,locaryn-image-gen-panel");
    for (var i = 0; i < panels.length; i += 1) {
      var panel = panels[i];
      var split = panel.querySelector(".locaryn-gen-split");
      if (!split) continue;
      var controls = split.children[0];
      var canvas = split.children[1];
      if (!controls) continue;

      // Un élément personnalisé est `inline` par défaut : son `clientWidth`
      // vaut zéro. On mesure donc le rectangle, et on remonte tant qu'il est
      // vide plutôt que de prendre une largeur fausse pour une largeur nulle.
      var available = usableWidth(split);
      styleSplit(split, available >= SPLIT_AT);
      styleControls(controls, controls.getBoundingClientRect().width >= CONTROLS_AT);
      if (canvas) styleCanvas(canvas);
      observeSize(split);
      observeSize(controls);

      // La version qui a réellement posé cette disposition. Sans elle, une
      // capture d'écran ne dit pas quel code rend, et on cherche un défaut de
      // mise en page là où il n'y a qu'un paquet resté en arrière.
      var tabs = controls.querySelector(".locaryn-gen-tabs");
      if (tabs) {
        put(tabs, "alignItems", "center");
        var badge = tabs.querySelector("[data-locaryn-image-version]");
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "locaryn-gen-hint";
          badge.setAttribute("data-locaryn-image-version", "");
          badge.title = "Version du paquet morph-image qui rend ce panneau";
          tabs.appendChild(badge);
        }
        put(badge, "marginLeft", "auto");
        put(badge, "whiteSpace", "nowrap");
        if (badge.textContent !== "v" + PANEL_VERSION) badge.textContent = "v" + PANEL_VERSION;
      }

      var wide = controls.querySelectorAll(WIDE_SELECTOR);
      for (var j = 0; j < wide.length; j += 1) {
        if (wide[j].parentNode !== controls) continue;
        put(wide[j], "gridColumn", "1 / -1");
      }
    }
  }

  /** La largeur réellement disponible, en remontant tant qu'elle est nulle. */
  function usableWidth(element) {
    var node = element;
    while (node && node.getBoundingClientRect) {
      var width = node.getBoundingClientRect().width;
      if (width > 0) return width;
      node = node.parentNode;
    }
    return 0;
  }

  var watched = typeof WeakSet === "function" ? new WeakSet() : null;

  /** Suivre la taille d'un conteneur, une seule fois par conteneur.
   *
   *  Observer `document.body` ne suffisait pas : replier le menu latéral ou
   *  ouvrir un panneau change la place du Studio sans toucher à celle de la
   *  page, et la disposition restait figée sur la mesure précédente. */
  function observeSize(element) {
    if (!window.__locarynImageSizeWatcher || !watched || watched.has(element)) return;
    watched.add(element);
    window.__locarynImageSizeWatcher.observe(element);
  }

  /** Le panneau se réécrit entièrement à chaque rendu, et la place dont il
   *  dispose change sans le prévenir : il faut suivre les deux. */
  function watchLayout() {
    if (!window.__locarynImageLayoutWatcher) {
      var pending = false;
      var replant = function () {
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () {
          pending = false;
          stampLayout();
        });
      };
      if (typeof ResizeObserver === "function") {
        window.__locarynImageSizeWatcher = new ResizeObserver(replant);
      }
      var mutations = new MutationObserver(replant);
      mutations.observe(document.body, { childList: true, subtree: true });
      window.addEventListener("resize", replant);
      window.__locarynImageLayoutWatcher = mutations;
    }
    stampLayout();
  }

  /** Où ce panneau tourne : `desktop`, `mobile` ou `web`.
   *
   *  La place disponible est déjà mesurée plus haut — un ordinateur en fenêtre
   *  réduite mérite la même mise en page qu'une tablette. La surface ne sert
   *  donc qu'à ce que la largeur n'apprend pas : sur un téléphone, une
   *  définition modeste, parce que c'est un appareil qui chauffe et dont la
   *  batterie compte. */
  function surface() {
    var b = bridge();
    return (b && b.surface) || "desktop";
  }

  /** Les proportions, en multiples de la résolution native du modèle : rendre
   *  un checkpoint Stable Diffusion 1.x en 1024 coûte quatre fois le calcul
   *  pour une image moins bonne. */
  var RATIOS = [
    { label: "Carré", detail: "1:1", w: 1, h: 1 },
    { label: "Paysage", detail: "16:9", w: 1.25, h: 0.703125 },
    { label: "Portrait", detail: "9:16", w: 0.703125, h: 1.25 },
    { label: "Photo", detail: "4:3", w: 1, h: 0.75 },
    { label: "Affiche", detail: "3:4", w: 0.75, h: 1 }
  ];

  /** Les définitions proposées, en plus de celle du modèle. Rendre au-delà de
   *  la résolution d'entraînement ne rend pas l'image meilleure — il la
   *  déforme — mais le choix appartient à qui regarde le résultat. */
  var SIZES = [
    { label: "Native", detail: "du modèle", base: 0 },
    { label: "Brouillon", detail: "512 px", base: 512 },
    { label: "Standard", detail: "768 px", base: 768 },
    { label: "Élevée", detail: "1024 px", base: 1024 },
    { label: "Maximale", detail: "1280 px", base: 1280 }
  ];

  var SAMPLERS = ["", "euler", "euler_a", "heun", "dpm2", "dpm++2s_a", "dpm++2m", "dpm++2mv2", "lcm"];
  var SCHEDULERS = ["", "discrete", "karras", "exponential", "ays", "gits"];

  /** Les trois façons de modifier une zone, telles que le moteur les nomme. */
  var EDIT_MODES = [
    { id: "preview", label: "Aperçu", hint: "Teinte la zone sans rien modifier." },
    { id: "recolor", label: "Recolorer", hint: "Change la couleur exactement, sans diffusion." },
    { id: "replace", label: "Remplacer", hint: "Redessine la zone avec le moteur." }
  ];

  /** Un multiple de 64 : les moteurs de diffusion travaillent par blocs. */
  function snap(value) {
    return Math.max(64, Math.round(value / 64) * 64);
  }

  /** La taille sur laquelle la famille du modèle a été entraînée. */
  function defaultResolution(name) {
    var lower = String(name || "").toLowerCase();
    var zImage = ["z_image", "z-image", "z-img", "z_img", "zimg"].some(function (part) {
      return lower.indexOf(part) >= 0;
    });
    if (zImage || lower.indexOf("flux") >= 0) return 1024;
    var large = ["sdxl", "sd_xl", "sd-xl", "sd3", "playground-v", "kolors", "pixart"].some(
      function (part) {
        return lower.indexOf(part) >= 0;
      }
    );
    return large ? 1024 : 512;
  }

  /** Les mêmes réglages par défaut que le moteur, pour que la valeur affichée
   *  soit celle qui sera réellement utilisée. */
  function defaultSampling(name) {
    var lower = String(name || "").toLowerCase();
    var turbo = ["turbo", "schnell", "lightning"].some(function (part) {
      return lower.indexOf(part) >= 0;
    });
    var zImage = ["z_image", "z-image", "z-img", "z_img", "zimg"].some(function (part) {
      return lower.indexOf(part) >= 0;
    });
    if (zImage) return { steps: turbo ? 8 : 20, cfg: 1.0 };
    if (lower.indexOf("flux") >= 0) return { steps: turbo ? 4 : 20, cfg: 1.0 };
    return { steps: turbo ? 6 : 20, cfg: 7.0 };
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function parseValue(value) {
    if (typeof value !== "string") return value || {};
    var current = value;
    for (var i = 0; i < 3; i += 1) {
      try {
        var parsed = JSON.parse(current);
        if (typeof parsed !== "string") return parsed || {};
        current = parsed;
      } catch (_) {
        return { text: value };
      }
    }
    return { text: value };
  }

  function toast(message, type) {
    var b = bridge();
    if (b && b.ui && b.ui.showToast) b.ui.showToast(message, type || "info");
  }

  /** Demander à l'application d'ouvrir un de ses écrans. */
  function openHostView(view) {
    var b = bridge();
    if (b && b.ui && b.ui.dispatchAction) b.ui.dispatchAction("navigate", { view: view });
  }

  /** L'interface simplifiée : la personne débute, les réglages fins se taisent. */
  function simpleUi() {
    var b = bridge();
    return !!(b && b.ui && typeof b.ui.mode === "function" && b.ui.mode() === "simple");
  }

  /** Ce que vaut chaque recommandation, du plus léger au plus lourd, en mots
   *  simples : la vitesse et la qualité, pas les quantifications. */
  var PICKS = [
    { label: "Rapide", plain: "Le plus léger. Idéal pour essayer : une image en une à deux minutes." },
    { label: "Équilibré", plain: "Plus de détails, toujours raisonnable sur une carte graphique moyenne." },
    { label: "Plus beau", plain: "Les plus belles images. Plus lourd et plus lent." }
  ];

  /** La plus petite variante de chaque modèle du catalogue de l'extension,
   *  rangées par poids. Le catalogue est la seule source : aucun modèle n'est
   *  écrit en dur ici. */
  function pickRecommendations(catalog) {
    var models = catalog && Array.isArray(catalog.models) ? catalog.models : [];
    return models
      .map(function (family) {
        var variants = Array.isArray(family.variants) ? family.variants.slice() : [];
        variants.sort(function (a, b) {
          return (a.storageGb || 0) - (b.storageGb || 0);
        });
        var v = variants[0];
        if (!v || typeof v.tag !== "string") return null;
        return {
          id: String(family.id || family.name),
          name: String(family.name || family.id),
          description: String(family.description || ""),
          storageGb: Number(v.storageGb || 0),
          tag: v.tag,
          downloads: Array.isArray(v.downloads) ? v.downloads : []
        };
      })
      .filter(Boolean)
      .sort(function (a, b) {
        return a.storageGb - b.storageGb;
      })
      .slice(0, 3);
  }

  function invoke(tool, input) {
    var b = bridge();
    if (!b || !b.tools || !b.tools.invoke) {
      return Promise.reject(new Error("Le pont d'outils de l'application n'est pas disponible."));
    }
    return Promise.resolve(b.tools.invoke(tool, input))
      .then(parseValue)
      .then(function (value) {
        if (value && value.error) throw new Error(value.error.message || value.error);
        return value;
      });
  }

  function assetUrl(path) {
    var b = bridge();
    if (b && b.files && b.files.assetUrl) return b.files.assetUrl(path);
    return path;
  }

  function normalizeModels(result) {
    var raw = result && Array.isArray(result.models) ? result.models : [];
    return raw
      .map(function (item) {
        if (typeof item === "string") return { name: item, missing: [] };
        return {
          name: String(item.name || item.path || ""),
          missing: Array.isArray(item.missing) ? item.missing : []
        };
      })
      .filter(function (item) {
        return item.name;
      });
  }

  function saveImage(url) {
    var link = document.createElement("a");
    link.href = url;
    link.download = "locaryn-image.png";
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function copyImage(url) {
    return fetch(url)
      .then(function (response) {
        if (!response.ok) throw new Error("image inaccessible");
        return response.blob();
      })
      .then(function (blob) {
        if (!navigator.clipboard || !window.ClipboardItem) {
          throw new Error("presse-papier image indisponible");
        }
        var item = {};
        item[blob.type || "image/png"] = blob;
        return navigator.clipboard.write([new ClipboardItem(item)]);
      });
  }

  class ImageGenPanel extends HTMLElement {
    constructor() {
      super();
      this.mode = "txt2img";
      this.models = [];
      this.selectedModel = "";
      this.prompt = "";
      this.negativePrompt = "";
      this.base = 1024;
      this.nativeBase = 1024;
      // Sur un téléphone, la définition la plus basse par défaut : le rendu
      // s'y fait sur le processeur, et 1024 px y prend des dizaines de minutes.
      this.sizeIndex = surface() === "mobile" ? 1 : 0;
      this.ratio = RATIOS[0];
      this.width = 1024;
      this.height = 1024;
      this.steps = 20;
      this.cfgScale = 7.0;
      this.seed = "";
      this.variants = 1;
      this.strength = 0.75;
      this.sampler = "";
      this.scheduler = "";
      this.clipSkip = "";
      this.sourceImage = null;
      this.editTarget = "";
      this.editMode = "preview";
      this.editColor = "#633e26";
      this.editPrompt = "";
      this.editStats = null;
      this.showAdvanced = false;
      this.uncensored = false;
      this.isGenerating = false;
      this.isLoadingModels = true;
      this.error = null;
      this.notice = null;
      this.currentResult = null;
      this.gallery = [];
      this.lightbox = null;
      this.recommended = null;
      this.installingTag = null;
    }

    connectedCallback() {
      this.render();
      this.refreshModels();
    }

    /** Lire le catalogue livré avec l'extension, une seule fois. */
    loadRecommendations() {
      var self = this;
      if (this.recommended !== null) return;
      this.recommended = [];
      var id = this.getAttribute("data-locaryn-extension-id");
      var host = typeof core !== "undefined" ? core : null;
      if (!id || !host || typeof host.readExtensionAsset !== "function") return;
      Promise.resolve(host.readExtensionAsset(id, "dist/marketplace.json"))
        .then(function (text) {
          self.recommended = pickRecommendations(JSON.parse(String(text || "{}")));
          self.render();
        })
        .catch(function (error) {
          console.warn("[morph-image] catalogue illisible :", error);
        });
    }

    /** Télécharger un modèle recommandé, sans quitter le panneau. */
    installRecommended(tag) {
      var self = this;
      var b = bridge();
      var pick = (this.recommended || []).filter(function (r) {
        return r.tag === tag;
      })[0];
      if (!pick) return;
      if (!b || !b.models || typeof b.models.install !== "function") {
        openHostView("models");
        return;
      }
      this.installingTag = tag;
      this.error = null;
      this.render();
      Promise.resolve(b.models.install({ tag: pick.tag, downloads: pick.downloads }))
        .then(function () {
          return self.refreshModels();
        })
        .catch(function (error) {
          self.error = String((error && error.message) || error);
        })
        .then(function () {
          self.installingTag = null;
          self.render();
        });
    }

    renderRecommendations() {
      var self = this;
      var picks = this.recommended || [];
      if (!picks.length) return "";
      var simple = simpleUi();
      var busy = this.installingTag !== null;
      return (
        '<div class="locaryn-gen-picks">' +
        picks
          .map(function (pick, index) {
            var meta = PICKS[index] || PICKS[PICKS.length - 1];
            var mine = self.installingTag === pick.tag;
            return (
              '<div class="locaryn-gen-pick' +
              (index === 0 ? " locaryn-gen-pick-first" : "") +
              '">' +
              '<div class="locaryn-gen-pick-head">' +
              '<span class="locaryn-gen-pick-badge">' +
              escapeHtml(meta.label) +
              "</span>" +
              '<span class="locaryn-gen-pick-size">' +
              escapeHtml(pick.storageGb.toFixed(1).replace(".", ",")) +
              " Go</span></div>" +
              '<strong class="locaryn-gen-pick-name">' +
              escapeHtml(pick.name) +
              "</strong>" +
              '<p class="locaryn-gen-hint">' +
              escapeHtml(simple ? meta.plain : pick.description) +
              "</p>" +
              '<button type="button" class="' +
              (index === 0 ? "locaryn-btn-primary" : "locaryn-btn-ghost") +
              ' locaryn-gen-pick-install" data-install="' +
              escapeHtml(pick.tag) +
              '"' +
              (busy ? " disabled" : "") +
              ">" +
              (mine ? "Téléchargement…" : "Installer") +
              "</button></div>"
            );
          })
          .join("") +
        "</div>"
      );
    }

    /** Appelé par l'hôte quand l'extension a été mise à jour sous nos pieds. */
    pluginUpdated() {
      this.refreshModels();
    }

    selectModel(name) {
      this.selectedModel = name;
      var sampling = defaultSampling(name);
      this.steps = sampling.steps;
      this.cfgScale = sampling.cfg;
      this.nativeBase = defaultResolution(name);
      this.applySize();
    }

    /** Recalcule les dimensions depuis la définition et le format choisis. */
    applySize() {
      var chosen = SIZES[this.sizeIndex] || SIZES[0];
      this.base = chosen.base || this.nativeBase;
      this.width = snap(this.base * this.ratio.w);
      this.height = snap(this.base * this.ratio.h);
    }

    refreshModels() {
      var self = this;
      this.isLoadingModels = true;
      this.render();
      return invoke("list_image_models", {})
        .then(function (result) {
          self.models = normalizeModels(result);
          var known = self.models.some(function (m) {
            return m.name === self.selectedModel;
          });
          if (!known) self.selectModel(self.models[0] ? self.models[0].name : "");
          self.error = null;
        })
        .catch(function (error) {
          self.models = [];
          self.error = String((error && error.message) || error);
        })
        .then(function () {
          self.isLoadingModels = false;
          self.render();
        });
    }

    generate() {
      if (this.mode === "edit") return this.editRegion();
      var self = this;
      var prompt = this.prompt.trim();
      if (!prompt) {
        this.error = "Décrivez l'image à produire avant de lancer la génération.";
        this.render();
        return;
      }
      if (this.models.length === 0) {
        this.error = "Aucun modèle de diffusion installé.";
        this.render();
        return;
      }
      if (this.mode !== "txt2img" && !this.sourceImage) {
        this.error = "Choisissez une image source pour ce mode.";
        this.render();
        return;
      }

      this.isGenerating = true;
      this.error = null;
      this.notice = null;
      this.render();

      var seed = parseInt(this.seed, 10);
      var clipSkip = parseInt(this.clipSkip, 10);
      return invoke("generate_image", {
        prompt: prompt,
        model: this.selectedModel || undefined,
        width: this.width,
        height: this.height,
        steps: this.steps,
        cfg_scale: this.cfgScale,
        negative_prompt: this.negativePrompt.trim() || undefined,
        input_image: this.sourceImage || undefined,
        strength: this.sourceImage ? this.strength : undefined,
        seed: isFinite(seed) ? seed : undefined,
        sampler: this.sampler || undefined,
        scheduler: this.scheduler || undefined,
        clip_skip: isFinite(clipSkip) ? clipSkip : undefined,
        uncensored: this.uncensored,
        variants: this.variants
      })
        .then(function (result) {
          var paths = Array.isArray(result.paths) ? result.paths : [];
          if (!paths.length) throw new Error("Le moteur n'a retourné aucun fichier image.");
          var image = { path: paths[0], url: assetUrl(paths[0]), prompt: prompt };
          self.currentResult = image;
          self.gallery = [image].concat(self.gallery).slice(0, 16);
          toast("Image générée", "success");

          var b = bridge();
          var sessionId = b && b.chat && b.chat.getSessionId ? b.chat.getSessionId() : null;
          if (sessionId && b.chat.appendAssistantMessage) {
            var markdown =
              "<!--locaryn-image:" + JSON.stringify(paths[0]) + "-->\n![](" + image.url + ")";
            b.chat.appendAssistantMessage(markdown).catch(function () {});
          }
        })
        .catch(function (error) {
          self.error = String((error && error.message) || error);
          toast(self.error, "error");
        })
        .then(function () {
          self.isGenerating = false;
          self.render();
        });
    }

    /** Modifier une seule zone, désignée en clair.
     *
     *  Un img2img global régénère toute la scène : à faible force rien ne
     *  bouge, à forte force le décor change aussi. La segmentation par
     *  description donne le masque qui manque, et l'aperçu permet de vérifier
     *  la sélection avant de toucher à l'image. */
    editRegion() {
      var self = this;
      if (!this.sourceImage) {
        this.error = "Choisissez l'image à retoucher.";
        this.render();
        return;
      }
      var target = this.editTarget.trim();
      if (!target) {
        this.error = "Décrivez la zone à modifier (ex. « le t-shirt »).";
        this.render();
        return;
      }
      if (this.editMode === "replace" && !this.editPrompt.trim()) {
        this.error = "Décrivez ce qui doit remplacer la zone.";
        this.render();
        return;
      }

      this.isGenerating = true;
      this.error = null;
      this.notice = null;
      this.editStats = null;
      this.render();

      return invoke("edit_image_region", {
        image: this.sourceImage,
        target: target,
        mode: this.editMode,
        color: this.editMode === "recolor" ? this.editColor : undefined,
        prompt: this.editMode === "replace" ? this.editPrompt.trim() : undefined,
        model: this.selectedModel || undefined,
        steps: this.steps,
        cfgScale: this.cfgScale,
        strength: this.strength
      })
        .then(function (result) {
          if (!result || !result.path) throw new Error("Aucune image retournée.");
          var image = { path: result.path, url: assetUrl(result.path), prompt: target };
          self.currentResult = image;
          self.editStats = {
            coverage: Number(result.coverage || 0),
            confidence: Number(result.confidence || 0),
            pieces: Number(result.pieces || 0)
          };
          if (self.editMode !== "preview") {
            self.gallery = [image].concat(self.gallery).slice(0, 16);
          }
          toast(self.editMode === "preview" ? "Sélection affichée" : "Zone modifiée", "success");
        })
        .catch(function (error) {
          self.error = String((error && error.message) || error);
          toast(self.error, "error");
        })
        .then(function () {
          self.isGenerating = false;
          self.render();
        });
    }

    /** Recopier ce que contiennent les champs libres avant un nouveau rendu :
     *  `innerHTML` les recrée, et la saisie en cours serait perdue. */
    captureInputs() {
      var promptEl = this.querySelector("#ig-prompt");
      if (promptEl) this.prompt = promptEl.value;
      var negEl = this.querySelector("#ig-negative");
      if (negEl) this.negativePrompt = negEl.value;
      var modelEl = this.querySelector("#ig-model");
      if (modelEl && modelEl.value) this.selectedModel = modelEl.value;
      var seedEl = this.querySelector("#ig-seed");
      if (seedEl) this.seed = seedEl.value;
      var skipEl = this.querySelector("#ig-clip-skip");
      if (skipEl) this.clipSkip = skipEl.value;
      var targetEl = this.querySelector("#ig-target");
      if (targetEl) this.editTarget = targetEl.value;
      var editPromptEl = this.querySelector("#ig-edit-prompt");
      if (editPromptEl) this.editPrompt = editPromptEl.value;
    }

    // ── Rendu ──────────────────────────────────────────────────────────────

    /** Mode simple sans modèle : seule l'étape d'installation s'affiche. */
    renderSetup() {
      if (!this.isLoadingModels) this.loadRecommendations();
      var picks = this.renderRecommendations();
      var body = picks
        ? picks
        : '<p class="locaryn-field-hint">' + (this.isLoadingModels ? "Recherche…" : "Aucun modèle proposé pour l'instant.") + "</p>";
      return (
        '<div class="locaryn-gen-setup">' +
        '<span class="locaryn-gen-label">Une dernière étape</span>' +
        '<h2 class="locaryn-gen-setup-title">Choisissez comment dessiner</h2>' +
        '<p class="locaryn-field-hint">' +
        "Un modèle est le « cerveau » qui dessine. Il se télécharge une fois, puis tout se fait sur votre ordinateur." +
        "</p>" +
        body +
        (this.error ? '<p class="locaryn-gen-error">' + escapeHtml(this.error) + "</p>" : "") +
        "</div>"
      );
    }

    renderModelBlock() {
      var self = this;
      var simple = simpleUi();
      // Mode simple : un seul modèle, choisi d'office — rien à sélectionner.
      if (simple && this.models.length > 0) return "";
      if (this.models.length === 0) {
        if (!this.isLoadingModels) this.loadRecommendations();
        var picks = this.renderRecommendations();
        return (
          '<section class="locaryn-gen-block locaryn-gen-wide">' +
          '<div class="locaryn-gen-block-head">' +
          '<span class="locaryn-gen-label">' +
          (simple ? "Choisissez un modèle pour commencer" : "Modèle de diffusion") +
          "</span>" +
          '<span class="locaryn-tag">' +
          (this.isLoadingModels ? "Recherche…" : "Aucun installé") +
          "</span></div>" +
          (picks
            ? '<p class="locaryn-field-hint">' +
              (simple
                ? "Un modèle est le « cerveau » qui dessine. Il se télécharge une fois, puis tout se fait sur votre ordinateur."
                : "Recommandés pour démarrer, du plus léger au plus détaillé. Le catalogue complet est dans le marketplace, filtre « Génération d'image ».") +
              "</p>" +
              picks
            : '<p class="locaryn-field-hint">Les modèles d\'image sont dans le catalogue de modèles, ' +
              "sous le filtre « Génération d'image ».</p>") +
          '<div class="locaryn-gen-actions" style="justify-content:flex-start">' +
          (simple
            ? ""
            : '<button type="button" class="locaryn-btn-ghost" id="ig-open-catalog">Catalogue complet</button>') +
          '<button type="button" class="locaryn-btn-ghost" id="ig-refresh">Chercher à nouveau</button>' +
          "</div></section>"
        );
      }

      var options = this.models
        .map(function (model) {
          var missing = model.missing.length
            ? " — " + model.missing.length + " fichier compagnon manquant"
            : "";
          return (
            '<option value="' +
            escapeHtml(model.name) +
            '"' +
            (model.name === self.selectedModel ? " selected" : "") +
            ">" +
            escapeHtml(model.name + missing) +
            "</option>"
          );
        })
        .join("");

      var current = this.models.filter(function (model) {
        return model.name === self.selectedModel;
      })[0];
      var warning =
        current && current.missing.length
          ? '<p class="locaryn-gen-error">Fichiers manquants : ' +
            escapeHtml(current.missing.join(", ")) +
            ". Réinstallez ce modèle depuis le catalogue pour récupérer ses compagnons.</p>"
          : "";
      var plural = this.models.length > 1 ? "s" : "";

      return (
        '<section class="locaryn-gen-block">' +
        '<div class="locaryn-gen-block-head">' +
        '<span class="locaryn-gen-label">Modèle de diffusion</span>' +
        '<span class="locaryn-gen-model-count">' +
        this.models.length +
        " installé" +
        plural +
        "</span></div>" +
        '<select class="locaryn-select" id="ig-model"' +
        (this.isGenerating ? " disabled" : "") +
        ">" +
        options +
        "</select>" +
        warning +
        (simple
          ? ""
          : '<div class="locaryn-gen-actions" style="justify-content:flex-start">' +
            '<button type="button" class="locaryn-btn-ghost" id="ig-refresh">Actualiser</button>' +
            '<button type="button" class="locaryn-btn-ghost" id="ig-open-catalog">Catalogue</button>' +
            "</div>") +
        "</section>"
      );
    }

    /** Les définitions offertes, avec ce que chacune donnerait en pixels. */
    renderSizes() {
      var self = this;
      var cells = SIZES.map(function (size, index) {
        var base = size.base || self.nativeBase;
        return (
          '<button type="button" class="locaryn-gen-choice' +
          (self.sizeIndex === index ? " locaryn-gen-choice-on" : "") +
          '" data-size="' +
          index +
          '">' +
          escapeHtml(size.label) +
          "<small>" +
          escapeHtml(size.base ? size.detail : base + " px") +
          "</small></button>"
        );
      }).join("");
      return (
        '<section class="locaryn-gen-block">' +
        '<div class="locaryn-gen-block-head">' +
        '<span class="locaryn-gen-label">Définition</span>' +
        '<span class="locaryn-gen-model-count">' +
        this.width +
        "×" +
        this.height +
        "</span></div>" +
        '<div class="locaryn-gen-choices">' +
        cells +
        "</div>" +
        '<p class="locaryn-gen-hint">Au-delà de la définition native du modèle, le calcul ' +
        "quadruple et l'image se dédouble plus qu'elle ne gagne en détail.</p>" +
        "</section>"
      );
    }

    /** La retouche ciblée : une zone décrite, un mode, rien d'autre. */
    renderEdit() {
      var self = this;
      var busy = this.isGenerating;
      var modes = EDIT_MODES.map(function (mode) {
        return (
          '<button type="button" class="locaryn-gen-choice' +
          (self.editMode === mode.id ? " locaryn-gen-choice-on" : "") +
          '" data-edit-mode="' +
          mode.id +
          '">' +
          escapeHtml(mode.label) +
          "</button>"
        );
      }).join("");

      var detail = "";
      if (this.editMode === "recolor") {
        detail =
          '<div class="locaryn-gen-field">' +
          '<label class="locaryn-gen-label" for="ig-color">Couleur cible</label>' +
          '<input type="color" id="ig-color" value="' +
          escapeHtml(this.editColor) +
          '"' +
          (busy ? " disabled" : "") +
          "></div>";
      } else if (this.editMode === "replace") {
        detail =
          '<div class="locaryn-gen-field">' +
          '<label class="locaryn-gen-label" for="ig-edit-prompt">Ce qui doit apparaître</label>' +
          '<input type="text" class="locaryn-input" id="ig-edit-prompt" placeholder="a brown leather jacket" value="' +
          escapeHtml(this.editPrompt) +
          '"' +
          (busy ? " disabled" : "") +
          "></div>";
      }

      var stats = this.editStats
        ? '<p class="locaryn-gen-hint">Sélection : ' +
          this.editStats.coverage.toFixed(1) +
          " % de l'image, confiance " +
          Math.round(this.editStats.confidence * 100) +
          " %, " +
          this.editStats.pieces +
          (this.editStats.pieces > 1 ? " morceaux" : " morceau") +
          ".</p>"
        : "";

      return (
        '<section class="locaryn-gen-block">' +
        '<label class="locaryn-gen-label" for="ig-target">Zone à modifier</label>' +
        '<input type="text" class="locaryn-input" id="ig-target" placeholder="le t-shirt, l\'étagère en bois…" value="' +
        escapeHtml(this.editTarget) +
        '"' +
        (busy ? " disabled" : "") +
        ">" +
        '<p class="locaryn-gen-hint">Visez un seul élément : « le cadre à gauche » plutôt ' +
        "que « les cadres ». La sélection est refusée si la description est trop vague.</p>" +
        '<div class="locaryn-gen-choices" style="margin-top:10px">' +
        modes +
        "</div>" +
        detail +
        stats +
        "</section>"
      );
    }

    renderControls() {
      var self = this;
      var busy = this.isGenerating;
      var isEdit = this.mode === "edit";
      var simple = simpleUi();
      if (simple && this.mode === "img2img") this.mode = "txt2img";

      var ratios = RATIOS.map(function (ratio, index) {
        var on = self.ratio === ratio ? " locaryn-gen-choice-on" : "";
        return (
          '<button type="button" class="locaryn-gen-choice' +
          on +
          '" data-ratio="' +
          index +
          '">' +
          escapeHtml(ratio.label) +
          "<small>" +
          escapeHtml(ratio.detail) +
          "</small></button>"
        );
      }).join("");

      var source =
        this.mode === "txt2img"
          ? ""
          : '<section class="locaryn-gen-block">' +
            '<span class="locaryn-gen-label">' +
            (isEdit ? "Image à retoucher" : "Image source") +
            "</span>" +
            '<div class="locaryn-gen-dropzone' +
            (this.sourceImage ? " locaryn-gen-dropzone-filled" : "") +
            '" id="ig-drop">' +
            (this.sourceImage
              ? '<img class="locaryn-gen-preview-img" src="' +
                escapeHtml(this.sourceImage) +
                '" alt="Image source"><div class="locaryn-gen-drop-text">Cliquer pour changer</div>'
              : '<div class="locaryn-gen-drop-text">Cliquer pour choisir une image</div>') +
            "</div>" +
            '<input type="file" id="ig-file" accept="image/*" hidden>' +
            "</section>";

      var advanced = this.showAdvanced
        ? '<section class="locaryn-gen-advanced-panel">' +
          '<div class="locaryn-gen-field">' +
          '<label class="locaryn-gen-label" for="ig-negative">Prompt négatif</label>' +
          '<input type="text" class="locaryn-input" id="ig-negative" placeholder="flou, déformation, basse qualité…" value="' +
          escapeHtml(this.negativePrompt) +
          '"' +
          (busy ? " disabled" : "") +
          "></div>" +
          '<div class="locaryn-gen-adv-row">' +
          '<div class="locaryn-gen-adv-item">' +
          '<div class="locaryn-gen-field-row"><span class="locaryn-gen-label">Étapes</span>' +
          '<span class="locaryn-gen-val" id="ig-steps-value">' +
          this.steps +
          "</span></div>" +
          '<input type="range" id="ig-steps" min="1" max="60" value="' +
          this.steps +
          '"' +
          (busy ? " disabled" : "") +
          "></div>" +
          '<div class="locaryn-gen-adv-item">' +
          '<div class="locaryn-gen-field-row"><span class="locaryn-gen-label">Guidage</span>' +
          '<span class="locaryn-gen-val" id="ig-cfg-value">' +
          this.cfgScale +
          "</span></div>" +
          '<input type="range" id="ig-cfg" min="0.5" max="20" step="0.5" value="' +
          this.cfgScale +
          '"' +
          (busy ? " disabled" : "") +
          "></div></div>" +
          '<div class="locaryn-gen-adv-row">' +
          '<div class="locaryn-gen-adv-item">' +
          '<div class="locaryn-gen-field-row"><span class="locaryn-gen-label">Variantes</span>' +
          '<span class="locaryn-gen-val" id="ig-variants-value">' +
          this.variants +
          "</span></div>" +
          '<input type="range" id="ig-variants" min="1" max="8" value="' +
          this.variants +
          '"' +
          (busy ? " disabled" : "") +
          ">" +
          '<p class="locaryn-gen-hint">Rendues en une seule passe : les poids et le ' +
          "prompt ne sont chargés qu'une fois.</p></div>" +
          '<div class="locaryn-gen-adv-item">' +
          '<div class="locaryn-gen-field-row"><span class="locaryn-gen-label">Force</span>' +
          '<span class="locaryn-gen-val" id="ig-strength-value">' +
          this.strength.toFixed(2) +
          "</span></div>" +
          '<input type="range" id="ig-strength" min="0.05" max="1" step="0.05" value="' +
          this.strength +
          '"' +
          (busy || !this.sourceImage ? " disabled" : "") +
          ">" +
          '<p class="locaryn-gen-hint">Part de l\'image source réécrite. Sans image ' +
          "source, ce réglage ne s'applique pas.</p></div></div>" +
          '<div class="locaryn-gen-adv-row">' +
          '<div class="locaryn-gen-adv-item">' +
          '<label class="locaryn-gen-label" for="ig-sampler">Échantillonneur</label>' +
          '<select class="locaryn-select" id="ig-sampler"' +
          (busy ? " disabled" : "") +
          ">" +
          SAMPLERS.map(function (name) {
            return (
              '<option value="' +
              escapeHtml(name) +
              '"' +
              (self.sampler === name ? " selected" : "") +
              ">" +
              escapeHtml(name || "Automatique") +
              "</option>"
            );
          }).join("") +
          "</select></div>" +
          '<div class="locaryn-gen-adv-item">' +
          '<label class="locaryn-gen-label" for="ig-scheduler">Planificateur</label>' +
          '<select class="locaryn-select" id="ig-scheduler"' +
          (busy ? " disabled" : "") +
          ">" +
          SCHEDULERS.map(function (name) {
            return (
              '<option value="' +
              escapeHtml(name) +
              '"' +
              (self.scheduler === name ? " selected" : "") +
              ">" +
              escapeHtml(name || "Automatique") +
              "</option>"
            );
          }).join("") +
          "</select></div></div>" +
          '<div class="locaryn-gen-adv-row">' +
          '<div class="locaryn-gen-adv-item">' +
          '<label class="locaryn-gen-label" for="ig-seed">Graine</label>' +
          '<input type="number" class="locaryn-input" id="ig-seed" placeholder="aléatoire" value="' +
          escapeHtml(this.seed) +
          '"' +
          (busy ? " disabled" : "") +
          ">" +
          '<p class="locaryn-gen-hint">Fixée, elle rejoue exactement le même rendu.</p></div>' +
          '<div class="locaryn-gen-adv-item">' +
          '<label class="locaryn-gen-label" for="ig-clip-skip">Saut CLIP</label>' +
          '<input type="number" class="locaryn-input" id="ig-clip-skip" min="1" max="12" placeholder="automatique" value="' +
          escapeHtml(this.clipSkip) +
          '"' +
          (busy ? " disabled" : "") +
          ">" +
          '<p class="locaryn-gen-hint">2 sur beaucoup de dérivés SD 1.5.</p></div></div>' +
          '<label class="locaryn-gen-hint" style="display:flex;align-items:center;gap:8px;cursor:pointer">' +
          '<input type="checkbox" id="ig-uncensored"' +
          (this.uncensored ? " checked" : "") +
          (busy ? " disabled" : "") +
          "> Mode sans filtre (utilise l'encodeur abliteré s'il est installé)</label>" +
          "</section>"
        : "";

      return (
        '<div class="locaryn-gen-col locaryn-gen-controls">' +
        '<div class="locaryn-gen-tabs">' +
        '<button type="button" class="locaryn-gen-tab' +
        (this.mode === "txt2img" ? " locaryn-gen-tab-active" : "") +
        '" data-mode="txt2img">Texte → Image</button>' +
        (simple
          ? ""
          : '<button type="button" class="locaryn-gen-tab' +
            (this.mode === "img2img" ? " locaryn-gen-tab-active" : "") +
            '" data-mode="img2img">Image → Image</button>') +
        '<button type="button" class="locaryn-gen-tab' +
        (this.mode === "edit" ? " locaryn-gen-tab-active" : "") +
        '" data-mode="edit">Retouche</button>' +
        "</div>" +
        this.renderModelBlock() +
        (isEdit
          ? ""
          : '<section class="locaryn-gen-block">' +
            '<label class="locaryn-gen-label" for="ig-prompt">' +
            (simple ? "Que voulez-vous voir ?" : "Description") +
            "</label>" +
            '<textarea class="locaryn-textarea locaryn-gen-textarea" id="ig-prompt" rows="5" placeholder="' +
            (simple ? "Une photo d\'un chat qui dort au soleil…" : "Décrivez l\'image à produire…") +
            '"' +
            (busy ? " disabled" : "") +
            ">" +
            escapeHtml(this.prompt) +
            "</textarea></section>") +
        source +
        (isEdit ? this.renderEdit() : "") +
        (isEdit
          ? ""
          : '<section class="locaryn-gen-block">' +
            '<span class="locaryn-gen-label">Format</span>' +
            '<div class="locaryn-gen-choices">' +
            ratios +
            "</div></section>" +
            (simple ? "" : this.renderSizes())) +
        (simple
          ? ""
          : '<button type="button" class="locaryn-gen-advanced-toggle' +
            (this.showAdvanced ? " locaryn-gen-advanced-open" : "") +
            '" id="ig-adv"><span>Options avancées</span>' +
            '<span class="locaryn-gen-advanced-summary">' +
            this.width +
            "×" +
            this.height +
            " · " +
            this.steps +
            " étapes · guidage " +
            this.cfgScale +
            "</span></button>" +
            advanced) +
        (this.error
          ? '<p class="locaryn-gen-error">' + escapeHtml(this.error) + "</p>"
          : "") +
        '<button type="button" class="locaryn-btn-primary locaryn-gen-generate-btn' +
        (busy ? " locaryn-gen-generate-btn-busy" : "") +
        '" id="ig-generate"' +
        (busy || (this.models.length === 0 && !isEdit) ? " disabled" : "") +
        ">" +
        (busy
          ? "Traitement en cours…"
          : isEdit
            ? this.editMode === "preview"
              ? "Voir la sélection"
              : "Modifier la zone"
            : this.mode === "txt2img"
              ? "Générer l'image"
              : "Transformer l'image") +
        "</button>" +
        "</div>"
      );
    }

    renderCanvas() {
      var body;
      if (this.isGenerating) {
        body =
          '<div class="locaryn-gen-canvas-inner">' +
          '<div class="locaryn-gen-placeholder"><div class="locaryn-gen-shimmer"></div>' +
          '<div class="locaryn-gen-pulse-ring"></div></div>' +
          '<p class="locaryn-field-hint">' +
          (simpleUi()
            ? "Votre ordinateur dessine l'image… cela peut prendre une à deux minutes."
            : "Diffusion en cours sur votre machine : de quelques secondes à plusieurs minutes selon le modèle.") +
          "</p>" +
          '<div class="locaryn-gen-progress-bar"><div class="locaryn-gen-progress-fill"></div></div>' +
          "</div>";
      } else if (this.currentResult) {
        body =
          '<div class="locaryn-gen-canvas-inner" style="max-width:none">' +
          '<img class="locaryn-gen-result-img" id="ig-result" src="' +
          escapeHtml(this.currentResult.url) +
          '" alt="' +
          escapeHtml(this.currentResult.prompt) +
          '">' +
          '<div class="locaryn-gen-actions" style="justify-content:center">' +
          '<button type="button" class="locaryn-btn-ghost" id="ig-save">Télécharger</button>' +
          '<button type="button" class="locaryn-btn-ghost" id="ig-copy">Copier</button>' +
          "</div></div>";
      } else {
        body =
          '<div class="locaryn-gen-canvas-inner">' +
          '<div class="locaryn-gen-icon">✦</div>' +
          '<p class="locaryn-field-hint">' +
          (this.models.length === 0
            ? "Installez un modèle à gauche pour commencer."
            : "Décrivez une image à gauche, puis lancez la génération. Le résultat s'affichera ici.") +
          "</p></div>";
      }

      var gallery = this.gallery.length
        ? '<section class="locaryn-gen-block">' +
          '<div class="locaryn-gen-block-head">' +
          '<span class="locaryn-gen-label">Images de cette session</span>' +
          '<span class="locaryn-gen-model-count">' +
          this.gallery.length +
          "</span></div>" +
          '<div class="locaryn-gen-thumbs">' +
          this.gallery
            .map(function (image, index) {
              return (
                '<figure class="locaryn-gen-thumb" data-thumb="' +
                index +
                '"><img src="' +
                escapeHtml(image.url) +
                '" alt="' +
                escapeHtml(image.prompt) +
                '" loading="lazy"><figcaption>' +
                escapeHtml(image.prompt) +
                "</figcaption></figure>"
              );
            })
            .join("") +
          "</div></section>"
        : "";

      return (
        '<div class="locaryn-gen-col">' +
        '<section class="locaryn-gen-block locaryn-gen-canvas">' +
        body +
        "</section>" +
        gallery +
        "</div>"
      );
    }

    render() {
      var lightbox = this.lightbox
        ? '<div class="locaryn-gen-lightbox" id="ig-modal">' +
          '<div class="locaryn-gen-lightbox-inner">' +
          '<img src="' +
          escapeHtml(this.lightbox.url) +
          '" alt="Agrandissement">' +
          '<div class="locaryn-gen-actions">' +
          '<button type="button" class="locaryn-btn-ghost" id="ig-lb-save">Télécharger</button>' +
          '<button type="button" class="locaryn-btn-ghost" id="ig-lb-copy">Copier</button>' +
          '<button type="button" class="locaryn-btn-ghost" id="ig-lb-close">Fermer</button>' +
          "</div></div></div>"
        : "";

      this.innerHTML =
        simpleUi() && this.models.length === 0
          ? this.renderSetup()
          : '<div class="locaryn-gen-split">' + this.renderControls() + this.renderCanvas() + "</div>" + lightbox;

      this.bindEvents();
      stampLayout();
    }

    bindEvents() {
      var self = this;

      var on = function (selector, event, handler) {
        var element = self.querySelector(selector);
        if (element) element.addEventListener(event, handler);
      };
      var onAll = function (selector, event, handler) {
        self.querySelectorAll(selector).forEach(function (element) {
          element.addEventListener(event, function () {
            handler(element);
          });
        });
      };

      on("#ig-prompt", "input", function (event) {
        self.prompt = event.target.value;
      });
      on("#ig-negative", "input", function (event) {
        self.negativePrompt = event.target.value;
      });
      on("#ig-model", "change", function (event) {
        self.captureInputs();
        self.selectModel(event.target.value);
        self.render();
      });
      on("#ig-refresh", "click", function () {
        self.captureInputs();
        self.refreshModels();
      });
      on("#ig-open-catalog", "click", function () {
        openHostView("models");
      });
      onAll("[data-install]", "click", function (element) {
        self.captureInputs();
        self.installRecommended(element.getAttribute("data-install"));
      });

      onAll("[data-mode]", "click", function (element) {
        self.captureInputs();
        self.mode = element.getAttribute("data-mode") || "txt2img";
        self.render();
      });
      onAll("[data-ratio]", "click", function (element) {
        self.captureInputs();
        self.ratio = RATIOS[Number(element.getAttribute("data-ratio"))] || RATIOS[0];
        self.applySize();
        self.render();
      });
      onAll("[data-size]", "click", function (element) {
        self.captureInputs();
        self.sizeIndex = Number(element.getAttribute("data-size")) || 0;
        self.applySize();
        self.render();
      });
      onAll("[data-edit-mode]", "click", function (element) {
        self.captureInputs();
        self.editMode = element.getAttribute("data-edit-mode") || "preview";
        self.render();
      });

      on("#ig-adv", "click", function () {
        self.captureInputs();
        self.showAdvanced = !self.showAdvanced;
        self.render();
      });
      on("#ig-steps", "input", function (event) {
        self.steps = Number(event.target.value);
        var label = self.querySelector("#ig-steps-value");
        if (label) label.textContent = String(self.steps);
      });
      on("#ig-cfg", "input", function (event) {
        self.cfgScale = Number(event.target.value);
        var label = self.querySelector("#ig-cfg-value");
        if (label) label.textContent = String(self.cfgScale);
      });
      on("#ig-variants", "input", function (event) {
        self.variants = Number(event.target.value);
        var label = self.querySelector("#ig-variants-value");
        if (label) label.textContent = String(self.variants);
      });
      on("#ig-strength", "input", function (event) {
        self.strength = Number(event.target.value);
        var label = self.querySelector("#ig-strength-value");
        if (label) label.textContent = self.strength.toFixed(2);
      });
      on("#ig-sampler", "change", function (event) {
        self.sampler = event.target.value;
      });
      on("#ig-scheduler", "change", function (event) {
        self.scheduler = event.target.value;
      });
      on("#ig-seed", "input", function (event) {
        self.seed = event.target.value;
      });
      on("#ig-clip-skip", "input", function (event) {
        self.clipSkip = event.target.value;
      });
      on("#ig-target", "input", function (event) {
        self.editTarget = event.target.value;
      });
      on("#ig-edit-prompt", "input", function (event) {
        self.editPrompt = event.target.value;
      });
      on("#ig-color", "input", function (event) {
        self.editColor = event.target.value;
      });
      on("#ig-uncensored", "change", function (event) {
        self.uncensored = event.target.checked;
      });

      on("#ig-generate", "click", function () {
        self.captureInputs();
        self.generate();
      });

      var fileInput = this.querySelector("#ig-file");
      on("#ig-drop", "click", function () {
        if (fileInput) fileInput.click();
      });
      if (fileInput) {
        fileInput.addEventListener("change", function () {
          var file = fileInput.files && fileInput.files[0];
          if (!file) return;
          var reader = new FileReader();
          reader.onload = function () {
            self.sourceImage = reader.result;
            self.render();
          };
          reader.readAsDataURL(file);
        });
      }

      on("#ig-result", "click", function () {
        self.lightbox = self.currentResult;
        self.render();
      });
      on("#ig-save", "click", function () {
        if (self.currentResult) saveImage(self.currentResult.url);
      });
      on("#ig-copy", "click", function () {
        if (self.currentResult) self.copyToClipboard(self.currentResult.url);
      });

      onAll("[data-thumb]", "click", function (element) {
        var index = Number(element.getAttribute("data-thumb"));
        if (self.gallery[index]) {
          self.lightbox = self.gallery[index];
          self.render();
        }
      });

      on("#ig-modal", "click", function (event) {
        if (event.target.id === "ig-modal") {
          self.lightbox = null;
          self.render();
        }
      });
      on("#ig-lb-close", "click", function () {
        self.lightbox = null;
        self.render();
      });
      on("#ig-lb-save", "click", function () {
        if (self.lightbox) saveImage(self.lightbox.url);
      });
      on("#ig-lb-copy", "click", function () {
        if (self.lightbox) self.copyToClipboard(self.lightbox.url);
      });
    }

    copyToClipboard(url) {
      copyImage(url)
        .then(function () {
          toast("Image copiée", "success");
        })
        .catch(function (error) {
          toast("Copie impossible : " + ((error && error.message) || error), "error");
        });
    }
  }

  if (!customElements.get("locaryn-image-panel")) {
    customElements.define("locaryn-image-panel", ImageGenPanel);
  }

  // Après la définition : si l'hôte tient déjà une classe plus ancienne, c'est
  // elle qui rendra, et seul ce rattrapage lui donnera la bonne disposition.
  if (document.body) {
    watchLayout();
  } else {
    document.addEventListener("DOMContentLoaded", watchLayout);
  }
})();
