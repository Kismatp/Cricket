# गल्ली क्रिकेट (Gully Cricket)

One-tap cricket in a Kathmandu alley, in 3D and in Nepali. Hit the rooftops, spare the windows, and bat until three wickets fall. Game 5 of my 10 games in 10 days challenge.

```bash
npm install
npm run dev      # http://localhost:5175
npm test         # rules and fairness tests
npm run balance  # how the game scores for players of different skill
npm run aim      # which way of choosing the direction pays best
npm run build    # static site in dist/
```

## How to play

One tap does both jobs. **Where** you tap is where the ball goes, and **when** you tap decides how well you hit it.

| | Choose the direction | Hit |
|---|---|---|
| **Phone or tablet** | Tap the side you want to hit to | The same tap, as the ball arrives |
| **Mouse** | Move | Click |
| **Keyboard** | Left and right arrows, or A and D | Space |

An arrow on the ground shows the direction. It turns gold when it lines up with a full water tank, and a perfect hit then lands on it. **ठ्याक्कै (perfect)** goes far and true. **छिटो (early)** drags the ball a little left and **ढिलो (late)** a little right, and both are weaker. Look for the gap between the fielders: always hitting straight gets you caught.

| Hit | Runs |
|---|---|
| Rooftop, or over the end line without a bounce | 6 |
| Along the ground, or off a wall, over the end line | 4 |
| Black water tank, once each over | 10 |
| Scooter in the side street | 5 |
| Anything else | 0 to 3 |

Three boundaries in a row make the next ball count double.

You lose a wicket if you are bowled, caught, or break one of the white glass windows. The ball gets faster, and slow balls, spin, extra fielders and more windows arrive as you go.

Esc or P pauses, M turns the sound off.

## Add your own voices

Record shouts such as "Chhakkaaa!" and drop them into `src/voices`. File names are explained in [src/voices/README.md](src/voices/README.md). Until then the crowd is synthesised.

## How it's built

- `src/game/`: the rules, with no drawing or sound, so they can be tested in Node. Every number is in `config.js`. `street.js` is the shape of the alley, shared by the rules and the 3D view.
- `src/view/`: the three.js scene. Every texture and model is made in code: `textures.js` the surfaces, `people.js` the players and their movements, `world.js` the street.
- `src/audio.js`: synthesised sounds and the voice clips.
- `src/main.js` and `src/ui.js`: the game loop, the menu and the score, with all the Nepali text.

`levels.js` and `progress.js` hold rules for matches, a shop and badges. The game does not use them, apart from the saved record.

## Deployment

Every push to `main` runs the tests, builds the game and publishes it to GitHub Pages. The repository needs **Settings → Pages → Source** set to **GitHub Actions** once.
