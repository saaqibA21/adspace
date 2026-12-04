# AddSpace

See an advertisement on a 3D street before it goes up: add your poster images, put them on
hoardings, a flyover, a train and more, then look at them as someone in a car, on a motorbike
or on foot would.

## Run it

    pip install -r requirements.txt
    python app.py

Open http://127.0.0.1:5058. The page loads three.js from a CDN, so it needs internet access.

## Use it

1. **Add your posters** (JPG, PNG or WebP; drop, paste or click). The first time, they are
   shared out over all the ad spaces, matched by shape. Or click **Try the sample posters**.
2. Pick an **ad space** (in the list, or click it in the 3D view), then click a **poster** to
   put it there. Choose how it fits: whole poster, fill (crops the edges), repeat or stretch.
   **Put on all spaces** and **Empty it** do what they say.
3. Look at it:
   - **Overview** - drag to turn, scroll to zoom, right-drag to pan.
   - **Car** / **Bike** - drives by itself. W / S faster or slower, A / D change lane,
     Space stops, drag to look around, double-click to look ahead again.
   - **Walking** - W A S D or arrows, Shift to hurry; **Auto** walks on by itself.
4. **Go to** jumps to just before an ad space. **Time** switches day, evening and night
   (ads lit or unlit). **Traffic** (none, light, busy) sets how many vehicles and people are
   about: in the car or on the bike you queue behind slower traffic, so change lane to pass.
   **Save picture** downloads the view as a PNG to send to someone.

Posters and where you put them stay in your browser. Nothing is uploaded to a server.

## Ad spaces

| Space | Size (m, width x height) |
| --- | --- |
| Roadside hoarding | 12 x 6 |
| Unipole | 10 x 5 |
| Overhead gantry | 7.5 x 2.2 |
| Street banner | 15 x 1.4 |
| Lamp-post banners | 0.9 x 2.2 |
| Bus shelter poster | 1.2 x 1.8 |
| Building wall ad | 9 x 13 |
| Flyover side panel | 14 x 1.5 |
| Flyover pillar wraps | 1.2 x 3.2 |
| Train full wrap (each coach) | 19.6 x 2.7, under the windows and doors |
| Train side panels | 9.6 x 1.2 |

Artwork made in the same proportions as its space shows without borders or cropping.

## Limits

- One fixed street: the road, flyover, railway and ad spaces cannot be moved or resized yet.
- It is not your real location, and sizes are typical ones, not a survey of any site.
- Traffic keeps left. Vehicles and people are simple generic shapes: they do not stop at the
  crossing, overtake or turn.
- The street looks like a good 3D model, not like a photograph of a real place.
- Busy traffic asks more of the graphics card; choose Light or None if movement is jerky.
- No measurement of how long or how clearly each ad is seen.
- Images only: export PDF or design files to JPG or PNG first.

## Photographs used

The surfaces and the daytime sky in `static/textures` are from [Poly Haven](https://polyhaven.com)
and are CC0 (free to use, including commercially, no credit required): asphalt_02,
concrete_pavers, concrete_wall_008, red_brick_03, plastered_wall_04, sparse_grass,
gravel_floor, and the sky kloofendal_48d_partly_cloudy_puresky (saved as `sky.hdr`).

## Files

`app.py` serves the page. `static/world.js` builds the street and ad spaces, `static/views.js`
the car, bike and walking views, `static/ads.js` reads and fits posters, `static/app.js` is the page, `static/traffic.js`
the vehicles and people, `static/materials.js` and `static/sky.js` the surfaces and lighting.
