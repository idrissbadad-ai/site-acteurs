// Liste des acteurs
const acteurs = [
  { id: "defunes", nom: "Louis de Funès", naissance: 1914, deces: 1983, couleur: "#c0392b", e: "",
    bio: "Acteur comique français connu pour ses grimaces et son énergie. Il devient une star dans les années 1960.",
    films: ["Le Corniaud", "La Grande Vadrouille", "Les Aventures de Rabbi Jacob"] },
  { id: "bourvil", nom: "Bourvil", naissance: 1917, deces: 1970, couleur: "#2980b9", e: "",
    bio: "Acteur et chanteur français, souvent dans des rôles de personnage naïf et gentil. Il a formé un duo célèbre avec Louis de Funès.",
    films: ["Le Corniaud", "La Grande Vadrouille", "Le Cercle rouge"] },
  { id: "gabin", nom: "Jean Gabin", naissance: 1904, deces: 1976, couleur: "#7f8c8d", e: "",
    bio: "Grand acteur du cinéma français, des années 1930 aux années 1970. Il a joué beaucoup de rôles de durs et de truands.",
    films: ["La Grande Illusion", "Le Quai des brumes", "Un singe en hiver"] },
  { id: "fernandel", nom: "Fernandel", naissance: 1903, deces: 1971, couleur: "#e67e22", e: "",
    bio: "Acteur comique marseillais célèbre pour son sourire. Il est surtout connu pour le rôle de Don Camillo.",
    films: ["Le Petit Monde de don Camillo", "La Vache et le Prisonnier", "Le Schpountz"] },
  { id: "ventura", nom: "Lino Ventura", naissance: 1919, deces: 1987, couleur: "#16a085", e: "",
    bio: "Acteur français d'origine italienne, ancien lutteur. Il a souvent joué des policiers et des gangsters.",
    films: ["Les Tontons flingueurs", "L'Armée des ombres", "L'aventure c'est l'aventure"] },
  { id: "belmondo", nom: "Jean-Paul Belmondo", naissance: 1933, deces: 2021, couleur: "#8e44ad", e: "",
    bio: "Acteur français de la Nouvelle Vague puis des films d'action. Il faisait lui-même la plupart de ses cascades.",
    films: ["À bout de souffle", "L'Homme de Rio", "Le Professionnel"] },
  { id: "chaplin", nom: "Charlie Chaplin", naissance: 1889, deces: 1977, couleur: "#34495e", e: "",
    bio: "Acteur et réalisateur britannique, star du cinéma muet. Il est connu pour son personnage de Charlot.",
    films: ["La Ruée vers l'or", "Les Temps modernes", "Le Dictateur"] },
  { id: "hepburn", nom: "Audrey Hepburn", naissance: 1929, deces: 1993, couleur: "#d35400", e: "e",
    bio: "Actrice britannique, icône d'élégance des années 1950 et 1960. Elle a aussi été ambassadrice de l'UNICEF.",
    films: ["Vacances romaines", "Diamants sur canapé", "My Fair Lady"] }
];

function getActeur(id) {
  return acteurs.find(function (a) { return a.id === id; });
}

// Initiales pour l'avatar : "Louis de Funès" -> "LF"
function initiales(nom) {
  return nom.split(" ")
    .filter(function (mot) { return mot[0] === mot[0].toUpperCase(); })
    .map(function (mot) { return mot[0]; })
    .join("").slice(0, 2);
}

// Nombre de résurrections, gardé dans le navigateur
function getResurrections(id) {
  return parseInt(localStorage.getItem("resurrection-" + id) || "0");
}

function ajouterResurrection(id) {
  const n = getResurrections(id) + 1;
  localStorage.setItem("resurrection-" + id, n);
  return n;
}
