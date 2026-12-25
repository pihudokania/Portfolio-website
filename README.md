# Portfolio

My portfolio, built around a 3D keyboard that spells my name. Press the keys, move the light with your mouse, and scroll to fly between projects.

Plain HTML, CSS and JavaScript. The keyboard is drawn with WebGL2, with no libraries and no build step.

## Run it

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Files

| File | What it does |
|---|---|
| `index.html` | All the text and the ShareX case study |
| `style.css` | Layout, colours, light and dark themes |
| `script.js` | Scrolling, key actions, sounds, the case study sheet |
| `keyboard.js` | The 3D keyboard: shapes, light, shadows, camera |

## Change things

- Add a resume: put `resume.pdf` in this folder and uncomment the Resume line in `index.html`.
- Change a key's colour: edit `cap` in the `keys` list in `keyboard.js`.
- Change a section's colour: edit "Each section borrows the colour of its key" in `style.css`.
