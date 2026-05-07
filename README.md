# 🧠 BrainBridge

**Garde ton cerveau actif pendant que l'IA travaille.**

---

## Le problème

Quand tu envoies une requête longue à Claude, ChatGPT ou Gemini, tu attends. Et pendant cette attente, tu ouvres TikTok, Instagram ou Twitter — et tu tombes dans une boucle de scroll passif qui détruit ta concentration.

## La solution

BrainBridge est une extension Chrome qui détecte automatiquement quand tu envoies une requête à une IA, et lance un mini-jeu directement sur la page pendant que tu attends. Quand l'IA a fini, le jeu s'arrête.

Pas de scroll passif. Pas de perte de contexte. Juste ton cerveau qui reste actif.

---

## Fonctionnement

```
Tu envoies une requête
        ↓
BrainBridge détecte l'envoi
        ↓
Une overlay s'ouvre automatiquement en bas à droite
        ↓
Tu choisis un jeu ou un exercice de relaxation
        ↓
L'IA finit → écran de bilan → tu lis la réponse
```

Le jeu ne se lance pas si la réponse est rapide (moins de 30 secondes).

---

## Jeux disponibles

| Jeu | Type | Débloqué |
|-----|------|----------|
| 🧮 Calcul Mental | QCM arithmétique, difficulté croissante | Dès le début |
| 🔲 Mémoire Visuelle | Mémorise et reproduis un motif | Dès le début |
| 🔤 Anagrammes | Reconstitue le mot mélangé | Dès le début |
| 🌬️ Respiration 4-7-8 | Technique anti-stress, réduit le cortisol | Dès le début |
| 🎮 Séquence | Répète la séquence de couleurs (Simon) | 50 pts |
| ⌨️ Frappe Rapide | Tape le mot avant la fin du timer | 80 pts |
| 🧠 Culture Générale | Questions vrai/faux | 120 pts |
| 🔍 Odd One Out | Trouve l'intrus dans la série | 160 pts |
| 🟦 Box Breathing | Méthode des Navy SEALs contre le stress | 200 pts |

Les jeux se débloquent au fur et à mesure que tu accumules des points. Le score est conservé entre les sessions.

---

## Plateformes supportées

- [Claude.ai](https://claude.ai)
- [ChatGPT](https://chatgpt.com)
- [Gemini](https://gemini.google.com)

---

## Installation

### Méthode simple (recommandée)

1. **Télécharge** le dossier `extension/` de ce repo (ou clone le repo)
2. Ouvre Chrome et va sur `chrome://extensions/`
3. Active le **Mode développeur** (toggle en haut à droite)
4. Clique **"Charger l'extension non empaquetée"**
5. Sélectionne le dossier `extension/`
6. Va sur ChatGPT, Claude ou Gemini — l'overlay s'ouvre automatiquement à ta prochaine requête

### Cloner le repo

```bash
git clone https://github.com/Warmvne/BrainBridge.git
cd BrainBridge
```

Puis charge le dossier `extension/` dans `chrome://extensions/`.

---

## Structure du projet

```
extension/
├── manifest.json     # Configuration de l'extension Chrome
├── content.js        # Logique principale : détection + jeux + overlay
└── overlay.css       # Styles de l'overlay
```

---

## Pourquoi les exercices de respiration ?

Le scroll passif sur les réseaux sociaux augmente le cortisol (hormone du stress). Les techniques de respiration intégrées (4-7-8 et Box Breathing) ont l'effet inverse — elles activent le système nerveux parasympathique et abaissent le cortisol en quelques minutes. Utiliser BrainBridge pendant une longue requête peut donc te laisser dans un meilleur état mental qu'avant de l'avoir envoyée.

---

## Contribuer

Les PR sont bienvenues. Les pistes d'amélioration :

- Détection via monkey-patch de `fetch` pour plus de fiabilité
- Nouveaux jeux (Sudoku, puzzles logiques…)
- Support Firefox
- Publication sur le Chrome Web Store
