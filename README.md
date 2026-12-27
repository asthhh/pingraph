# Pingraph

Graphs a blind student can feel, made with a printer and a pin.

Type a formula, a small table or the corners of a shape. Pingraph lays it out as a page of dots with braille labels and prints the **back** of that page as a mirror image. A teacher or parent pushes the dots through from the printed side, turns the sheet over, and the graph stands up in the right direction.

![A drawing of the three steps: print the back and push each dot with a pin, about 7 minutes a sheet, then turn it over and the graph stands up](docs/7-making.jpg)

Open `index.html` through any web server. There is no build step, no account and no server code.

## Try it in one minute

Open https://asthhh.github.io/pingraph/ and press **Feel it now, in the dark**. The screen goes black, every dot clicks under the mouse or finger, and a guide leads you to the turning points in English, Russian or Kazakh. At the end you see the graph and the path your finger took. It shows a sighted teacher what the paper will be like before anyone picks up a pin. Arrow keys work too.

## Why

Machines that make tactile graphics are expensive: a compact embosser is [listed at £2,112 by RNIB](https://shop.rnib.org.uk/products/viewplus-tiger-embraille-embosser). In Astana, a teacher at school-gymnasium No. 10, which has five classes for blind and low-vision children, [told NewTimes.kz](https://newtimes.kz/obshchestvo/169759-kazahstanskie-shkoly-ne-mogut-obespechit-uchebnikami-nezryachih-detej) that science textbooks are missing for several grades. A graph for tomorrow's lesson should not have to wait for a machine.

## What it does

- Functions (one or two), points, bars and geometric shapes with lettered corners, on A4.
- **Listen**: a sound follows the lines the way a finger would. Pitch is height, left and right match the sheet, a click marks x = 0. A student can compare what the ear and the finger find.
- **Feel it now, in the dark**: the sheet on a black screen, with clicks, vibration on phones that allow it, and spoken directions in centimetres.
- Number axes, title and names in uncontracted braille: English, Russian and Kazakh.
- A plain-words description of each page (turning points, side lengths, angles), so a blind teacher can check it with a screen reader before it is made.
- A 100 mm ruler on the printout, because braille at the wrong scale cannot be read.
- A front view and SVG for schools that do have swell paper.
- The interface is in English, Russian and Kazakh.

## How the page is laid out

| Rule | Value |
|---|---|
| Dots within a braille cell | 2.5 mm |
| Cell to cell | 6.2 mm |
| Braille to any other element | at least 6 mm (the [usual minimum](https://tactilegraphics.org/readability.html) is 1/8 inch, about 3.2 mm) |
| Any two dots | at least 1.9 mm, so the paper does not tear |
| Curve | large dots every 3 mm; a second curve every 6 mm |
| Axes | small dots every 3 mm; zero lines every 6 mm |

Where lines meet, the less important one gives way: a zero line stops before the curve instead of blurring it.

## Tests

`npm test` needs Node 20 or newer and no packages. It checks:

- 52 strings in three languages against braille from [liblouis](https://liblouis.io) 3.29 (`en-ueb-g1`, `ru-litbrl`, `kk`);
- spacing and margins on 22 sample pages, dot by dot;
- side lengths, angles and equal scale in shapes, and that every corner gets its letter;
- that the sound rises where the curve rises and stays silent across a break;
- that someone who only follows the spoken directions reaches every place, in all three languages;
- that curve dots lie on the curve, breaks stay open, and the back is the exact mirror image.

## Sheets to try

[Three ready pages](docs/print-sheets.pdf): a circle (192 dots), a triangle (276) and a parabola (423). Print at 100% on thick paper and check the 100 mm ruler.

## Limits

- No blind reader has tested a finished sheet yet. The spacing follows published guidance, but only a reader can say how it feels.
- The Russian and Kazakh labels use a literary braille table, not a special mathematical notation.
- The Kazakh interface text needs review by a teacher of blind students.
- Pricking takes minutes per page. For many copies, a machine is better.

## Related work

[TouchSight](https://github.com/N-H-L/touchsight) turns photos of textbook diagrams into tactile drafts for swell paper. Pingraph starts from the mathematics instead of a picture and is made for places without swell paper.

## Licence

MIT. The Commissioner font is under the SIL Open Font License (`assets/fonts/OFL.txt`).
