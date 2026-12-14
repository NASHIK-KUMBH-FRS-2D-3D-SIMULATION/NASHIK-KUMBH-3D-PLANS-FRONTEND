# User Guide — Kumbh Railway Stations CCTV Plans

This guide explains, step by step, how to use the CCTV plans of the five Kumbh railway stations: the **2D plan** (a map you can zoom) and the **3D digital twin** (a model of the station you can walk around in). No technical knowledge is needed. Every screen is shown with a picture.

> **Tip:** In a hurry? Read [Quick start](#quick-start-in-five-steps) — five steps, two minutes.

## What this app is

The app shows where every CCTV camera, junction box and cable is planned at the stations of tender **BSL-N-SNT-20-2026-27** (Bhusawal Division, Central Railway), for the **Nashik Simhastha Kumbh Mela 2027**.

| You can… | Where |
|---|---|
| See every camera on a map, with its type and number | 2D plan |
| Walk around the station in 3D and see each camera on its pole | 3D view |
| Count cameras, poles, junction boxes and cable, region by region | Details |
| Highlight one kind of item (for example all junction boxes) | Legend, at the bottom |
| See how a Kumbh crowd would move and where it gets crowded | Crowd simulation (3D) |
| Practise the command centre: all five stations, yellow line, breakdowns, diversions, evacuation, camera views and AI alerts | Crowd simulation → **Dashboard** (3D) |
| Switch between the five stations | Station line, at the bottom |

The five stations, from the Manmad end to the Mumbai end: **Kasbe Sukene** (KBSU), **Kherwadi** (KRWD), **Odha** (ODHA), **Nasik Road** (NK) and **Devlali** (DVL).

> **Note:** Crowd numbers in the app are a **simulation** for planning — not live camera data. Quantities at Nasik Road follow the preliminary survey; at the other four stations they are a planned design, not yet surveyed.

## Quick start in five steps

1. **Sign in** with your email and password, then click **Sign in**.
2. **Pick a station** on the station line at the bottom of the screen (for example **Odha**). It opens straight away.
3. **Choose 2D or 3D** with the switch at the top right.
4. **Click a camera** on the map (2D) or in the model (3D). A card shows its camera ID, type, junction box and cable length.
5. **Open the menu** (☰, top left) → **Details** to see all quantities and the full camera list, and to export or print them.

To start again at any time, click **Reset** at the bottom of the screen.

## Signing in and out

![The sign-in screen](guide/img/login.png)

1. Type your **Email** and **Password**. Click the eye button to show or hide the password while typing.
2. Click **Sign in** (or press <kbd>Enter</kbd>).
3. The app opens the station and view you used last. The very first time, it opens **Nasik Road** in **2D**.

If something is wrong, a red message says what: *“Enter your email and password.”* (a field is empty) or *“Email or password is incorrect.”*

![A wrong password gives a clear message](guide/img/login-error.png)

**You stay signed in** — after a refresh, in a new tab, even after closing the browser — until you sign out.

**To sign out:** click your round initials at the top right → **Sign out**, or open the menu (☰) → **Sign out**. Always sign out on a shared computer.

![The account card with Sign out](guide/img/profile.png)

## The screen at a glance

The screen has the same parts in 2D and 3D.

![The parts of the screen (2D plan)](guide/img/2d-callouts.png)

1. **Zoom buttons** (2D, bottom left): **+** and **−**.
2. **Station line**: the five stations; click one to open it.
3. **Bottom bar**: the legend (click to highlight), **Reset**, and the **Layers** switches.

### The top bar

![The top bar in 2D](guide/img/header-2d.png)

1. **Menu (☰)**: search, overview, details, crowd summary, regions, entries & exits, sign out.
2. **Station name**: the station you are looking at.
3. **2D / 3D**: switch between the map and the 3D model.
4. **Light / Dark**: the colour theme. In 3D, Dark also turns the scene to night.
5. **Full screen**: use the whole screen; click again (or press <kbd>Esc</kbd>) to leave it. (Not shown on phones, which mostly cannot do this.)
6. **Your account**: your details and **Sign out**.

In 3D the top bar has more controls:

![The top bar in 3D](guide/img/header-3d.png)

1. **Simulation**: set up and start a crowd simulation.
2. **Counters**: people **Entered**, **Exited**, **Inside**, and **Trains in / out**, with the simulated clock. Click a counter to see its details.
3. **Follow**: an automatic fly-through — **Off**, **Inside** (walk at eye level) or **Outside** (fly over the station).
4. **2D / 3D** and **Light / Dark**, as above.
5. **Alerts bell**: crowd warnings. A red or orange number shows new ones.

While a simulation runs, the counters fill in and the clock shows the simulated time:

![The counters while a simulation runs](guide/img/3d-running.png)

On a narrow screen some labels are hidden to save space; the buttons stay.

## Switching stations — the station line

![The station line: the station shown is blue](guide/img/station-line.png)

The strip just above the bottom bar is the railway line, end to end, from **← Manmad** on the left to **Mumbai →** on the right, with the five stations on it in their real order. The station you are looking at is **blue**.

- **Click any other station** to open it. It opens in the view you are in (2D stays 2D, 3D stays 3D).
- After you switch, a small train runs along the line from the station you came from to the new one, stops there, and goes. It is only a reminder of where you came from.

![After a switch, the train runs from the previous station to the new one](guide/img/train.png)

On a phone the other stations show their short codes (KBSU, KRWD, ODHA, DVL).

While a **crowd simulation** runs, every station on the line also shows a **coloured dot**: green *comfortable*, amber *busy*, orange *crowded*, red *too crowded*. A **red ring** round the dot means that station has an urgent alert. Point at a station to read it in words. See [All five stations at a glance](#all-five-stations-at-a-glance).

> **Tip:** You can also bookmark or share a station: the address shows the station and view, for example `…/odha/3d`.

## The 2D plan

![The 2D plan of Nasik Road: the whole station](guide/img/2d-overview.png)

The 2D plan is a map of the station seen from above, drawn to scale along the track. A ruler at the top shows the distance from the station building (**0 · station**), with the **Manmad** end on the left.

### Moving around the map

| To… | Do this |
|---|---|
| Move the map | Drag it with the mouse (or one finger) |
| Zoom in or out | Mouse wheel, or the **+** / **−** buttons (bottom left) |
| Zoom in quickly at a spot | Double-click it |
| Zoom on a phone or tablet | Pinch with two fingers |
| Go back to the whole station | **Reset** (bottom bar), or menu → **Overview** |

### Regions

The station is divided into regions — platforms, foot over bridges (FOBs), entries, holding areas, yards and so on. When you see the whole station, each region has a coloured **pin** showing how many cameras it has.

- **Click a pin** (or a purple **FOB** tag) to go to that region. The map zooms to it and everything else fades.
- A **region bar** appears at the bottom with the region's name and its counts (cameras, bullet, dome, PTZ, 4K analytics, junction boxes).
  - **‹** and **›** step to the previous or next region.
  - **Details** opens the quantities for this region.
  - **Whole station** goes back to the full view.

![A region in focus (FOB-1), with the region bar at the bottom](guide/img/2d-region.png)

### Cameras and the camera card

Each camera point is drawn with its type:

| Symbol | Type |
|---|---|
| Red rectangle, pointing the way it looks | **Bullet** camera (fixed, Full HD) |
| Blue circle with a dot | **Dome** camera (Full HD) |
| Purple circle with a ring | **PTZ** camera (can turn and zoom) |
| Pink box with a lens | **4K analytics** camera (face recognition, left object, crowd) |
| Small green square | **GI pole** (a camera on its own pole) |
| Dashed ring around a point | A point **added** beyond the survey |

- **Point at a camera** to see its location and what is mounted there.
- **Click a camera** to select it. Its cable route lights up and a **camera card** opens at the top right with:
  - the **camera ID(s)** and type, for example *NK-ENT1-11F · 4K analytics*;
  - the **junction box** it connects to;
  - the length of its **Cat-6E cable**;
  - a **View** button next to each camera: see what that camera sees (see [Camera view](#camera-view)).
- Click empty map (or press <kbd>Esc</kbd>) to deselect it.

![A selected camera and its card](guide/img/2d-camera-card.png)

### Coverage (what each camera sees)

Switch on **Coverage** in the Layers to see each camera's field of view as a coloured shape, cut off by buildings. A PTZ camera's area has a dashed edge. Coverage is hidden when you are zoomed far out, unless a camera is selected.

![Coverage switched on for Platform 4](guide/img/2d-coverage.png)

### Cables and junction boxes

- **OFC** (optical fibre): solid where measured in the survey, dashed where estimated. Small diamonds are cable joints.
- **JB**: junction boxes (blue squares marked JB). Each feeds a few cameras. On the platforms a junction box hangs on a shelter column or on one of its cameras' poles, 2 m clear above the floor, as a field team fixes it; only where nothing stands close by does it have a pole of its own.
- **Cat-6E**: the network cable from each junction box to its cameras.
- **People**: arrows for the passenger routes, with the entry and exit gates.

## The 3D digital twin

![The 3D digital twin of Nasik Road](guide/img/3d-overview.png)

The 3D view is a model of the whole station — platforms, bridges, buildings, tracks, trains and people — with every camera on its pole or wall. The first time it opens, a sketch of the station shows while it loads (*Loading 3D station…*).

![The 3D controls](guide/img/3d-callouts.png)

1. **Compass and direction** (top left): which way you are facing, for example *Facing East · PF-4 side*. **Drag** the compass to turn and tilt; **click** it for the standard view (Manmad end on the left).
2. **Control pad** (bottom left): **Move / Turn** at the top chooses what dragging the mouse does. Below it is the round **360° dial**: it works like the PTZ joystick in a control room. Drag the blue **360°** knob any way: left / right turns the view all the way round, up / down looks up or down; the further you push, the faster it turns; let go and it stops. The buttons under the dial move and zoom (hold a button to keep going). The centre button goes back to the region (or the whole station), the **house** button gives the standard view (Manmad end on the left), and **?** shows all the controls.
3. **Street View figure** (bottom right): drag it onto the station to walk inside at eye level.

### Moving around in 3D

| To… | With the mouse | With the keyboard |
|---|---|---|
| Move (like a map) | Drag (in **Move** mode) | Arrow keys |
| Turn and tilt | The **360° dial** on the control pad, or right-drag (in Move mode), or drag (in **Turn** mode), or drag the compass | <kbd>Q</kbd> / <kbd>E</kbd> turn, <kbd>R</kbd> / <kbd>F</kbd> tilt |
| Zoom | Mouse wheel | <kbd>+</kbd> / <kbd>−</kbd> |
| Whole station | Centre pad button, or **Reset** | <kbd>0</kbd> |
| Standard direction | Click the compass | <kbd>H</kbd> |

On a touch screen, one finger moves (or turns, in Turn mode) and two fingers zoom and rotate.

![The ? button lists every 3D control](guide/img/3d-help.png)

### Going to a region, selecting a camera

- **Click a region pin** in the model (or pick a region in the menu) to fly there.

![Flying to a region (FOB-1) in 3D](guide/img/3d-region.png)

- **Click a camera** (or its pole) to select it: the view moves to it, a ring marks it, its coverage is shown, and the **camera card** opens — the same card as in 2D.

![A selected camera in 3D, with its card](guide/img/3d-camera.png)

Zoom in to see the details: cameras on their poles and brackets, junction boxes, platforms, and passengers walking.

![Close up: cameras, poles and passengers](guide/img/3d-closeup.png)

### Street View: walk inside the station

1. **Drag the yellow figure** (bottom right) onto the station. The places you can walk turn **blue**, and a label shows the place name (or *Not walkable*).
2. **Drop it** on a blue area: you now stand there at eye level.
   - Or **click** the figure to show the blue areas and *Go inside* icons, then click an icon.
3. While walking:
   - **drag** to look around;
   - **click the floor** or a white **arrow** to walk; <kbd>↑</kbd> / <kbd>↓</kbd> walk, <kbd>←</kbd> / <kbd>→</kbd> turn;
   - click a **stair, lift or escalator chip** (for example *↑ FOB-1 · Stairs*) to change level;
   - the mouse wheel zooms the view.
4. Click **Exit** (or press <kbd>Esc</kbd>) to go back to the map.

### Follow: an automatic tour

Use **Follow** in the top bar for a guided tour that runs by itself:

- **Inside**: walk at eye level — main entrance → booking hall → platforms → over the foot over bridges, end to end.
- **Outside**: fly over the whole station from the Manmad end to the Mumbai end, then through the regions.

![Follow · Inside: the tour at eye level](guide/img/3d-follow.png)

While the tour runs, the bottom bar shows its controls: **Pause / Resume** (or <kbd>Space</kbd>), **Slower** / **Faster** (0.25× to 2×), **Stop**, and which part of the tour you are on. Choose **Off** to stop. If you stop part-way, starting the same tour again carries on from there.

### Heat map: how crowded is it?

Switch on **Heat map** in the Layers (3D only). The floors of the platforms, bridges and forecourts are coloured by how many people stand there; roofs turn see-through so you can see the floors.

Click the colour key (bottom right) to see what the colours mean:

![The heat map and its key](guide/img/3d-heatmap.png)

| Colour level | People per m² | What it means |
|---|---|---|
| Comfortable | 0 – 0.5 | Plenty of space. People walk freely. |
| Getting busy | 0.5 – 1 | People start to slow down. |
| Crowded | 1 – 2 | People bump into each other. Guide them to quieter places. |
| Very crowded | 2 – 4 | People can hardly move. Stop more people coming in. |
| Danger | 4 or more | Risk of a crush. Clear the area now. |

The heat map works from the walking passengers, and from the simulation's numbers while a simulation runs. It is simulated data, not live camera data.

### Flow: which way people walk

Switch on **Flow** in the Layers (3D only, during a simulation). Arrows show people **coming in** (green) and **going out** (blue) at every entry, exit and foot over bridge, with people per minute. A tag turns red where people crowd both ways. Before a simulation the key says *Start a simulation*.

Flow also shows the **routes to the station**: green arrows walk along each road of the plan (at Nasik Road, *Station Road* and the *PF-4 back road*) from both of its ends to the entries on it, then into each entry. The tag at each end says how many people a minute arrive from that end, for example *Station Road · from Devlali / Mumbai (LTT) ▲55/min*. The same figures are in the panel's **Flow** tab under *Arriving by road*. The route from the Simhastha Ghat is added when its data is received from the State Government.

![Flow arrows during a simulation](guide/img/3d-flow.png)

### People, trains and the night view

- Passengers walk on the platforms, bridges and forecourts (switch them off with **People** in the Layers). They come in from the roads through the gates and the main entrance, and go out the same way; they walk and wait behind the yellow line, clear of benches, stalls and poles. Someone stands between the yellow line and the edge only when the simulation says people are there (the *too close to the edge* alert).
- Trains come in, stand at the platforms and leave; a goods train passes. This is for context — not the real timetable.
- **Dark** theme turns the 3D scene to night: moonlight, and a soft light under each camera.

## Highlighting with the legend

The legend at the bottom left lists every kind of item: **Bullet**, **Dome**, **PTZ**, **4K analytics**, **GI pole**, **Junction box**, **Cat-6E**, **OFC**, **OFC joint**.

![The bottom bar: legend, Reset and Layers](guide/img/footer.png)

1. **Legend**: click an item to highlight it.
2. **Reset**: back to the start.
3. **Layers**: switch things on and off.

**To highlight:** click a legend item. Everything else dims, in 2D and in 3D. Click more items to add them — several can be highlighted together. Click an item again to remove it.

A **Highlighted** bar at the top shows what is highlighted, with the count at this station (for example *Junction boxes 122*, *OFC 8.04 km*). Click the **×** on a chip to remove that item, or **Show all** to clear everything.

![Junction boxes and OFC highlighted in 2D](guide/img/2d-highlight.png)

In 3D, each highlighted item gets a small pin in its colour, standing on its exact spot:

![Bullet cameras and junction boxes highlighted in 3D](guide/img/3d-highlight.png)

> **Tip:** Highlighting cables, junction boxes or joints switches their layer on for you, and off again when you stop highlighting.

### Reset

**Reset** clears every highlight, the region and the selected camera, and goes back to the whole-station view (it also leaves Street View). It is the quickest way to start again.

## Layers: what is shown

The **Layers** switches at the bottom right turn things on and off. A switch with a dot is on.

| Layer | Shows | Starts |
|---|---|---|
| **Coverage** | What each camera sees (field of view) | Off |
| **OFC** | Optical-fibre cable routes and joints | Off |
| **OFC joints** | Cable joints, larger, with their IDs | Off |
| **JB** | Junction boxes | On |
| **Cat-6E** | Cable from each junction box to its cameras | Off |
| **People** | Passenger routes (2D) or walking people (3D) | On |
| **Heat map** | How crowded each floor is (3D only) | Off |
| **Flow** | Which way people walk, per minute (3D only) | Off |
| **Labels** | Names of places and cameras | On |

Layers go back to these settings when the page is reloaded.

## The menu: search, regions and more

Click **☰** (top left) to open the menu. Close it with **×**, a click outside, or <kbd>Esc</kbd>.

![The menu](guide/img/side-menu.png)

- **Search** (*Find camera, point or place…*): type at least two letters of a region (*PF1*, *FOB-2*), a place (*PF-3 column 4*), a camera ID (*NK-PF1-03B*), a point (*P001*) or a junction box (*JB-…*). Click a result to go straight there.

![Searching for a place](guide/img/search.png)

- **Overview**: back to the whole station.
- **Details**: quantities and lists (see the next section).
- **Sign out**.
- **Regions**: every region, in groups (Station building & entries, Platforms, Foot over bridges, Holding areas, Yards & approaches). Click one to go there; click it again to go back to the whole station.
- **Entries & exits**: each gate, marked *In*, *Out* or *In · Out*. Click one to go to it.

## Details: quantities and lists

Open **☰ → Details** (or **Details** in the region bar). Five tabs:

- **Materials**: every item to supply with its quantity — cameras of each type, licences, servers, poles, junction boxes, switches, cable, ducts.

![Details · Materials](guide/img/details-materials.png)

- **Region-wise Quantities**: cameras, poles, junction boxes and cable for each region, with the total. The region you are in is outlined.

![Details · Region-wise Quantities](guide/img/details-region.png)

- **OFC Cable**: each fibre route from the CCTV control room, how it was measured (survey or estimated) and its length.

![Details · OFC Cable](guide/img/details-ofc.png)

- **Camera List**: every camera — ID, type, location, region and junction box — grouped by region.

![Details · Camera List](guide/img/details-list.png)

- **All Stations**: the materials of all five stations side by side — one row per material, one column per station (Kasbe Sukene, Kherwadi, Odha, Nasik Road, Devlali, from the Manmad end to the Mumbai end, the station you have open shaded) and the **Grand total** on the right. The tab takes a few seconds the first time, while the other four stations are worked out in the background.
  - **Export PDF (1 sheet)** prints a clean one-page summary, A4 landscape: the same table with the LOA Sch-A item numbers, a *Total cameras* line and the caution note. Choose *Save as PDF* in the print window.
  - **Export CSV** downloads the same table as a spreadsheet (*All_Stations_CCTV_material_breakdown.csv*).

Every tab carries the same caution note: the quantities are as per the site survey and the plan, may change once execution starts depending on actual site conditions, and will be confirmed by a joint measurement at site.

At the top of the window:

- **Export CSV** downloads the full camera schedule as a spreadsheet file (for example *Nasik_Road_CCTV_camera_schedule.csv*), one row per camera.
- **Print / PDF** prints the station's four tabs (Materials to Camera List) as one document — choose *Save as PDF* in the print window to keep a copy.
- **Close** (or <kbd>Esc</kbd>).

### How camera IDs read

A camera ID such as **NK-ENT1-11F** means: station **NK** (Nasik Road) · region **ENT1** (First entry) · number **11** · type **F**.

| Letter | Type |
|---|---|
| B | Bullet |
| D | Dome |
| P | PTZ |
| F | 4K analytics |

## Crowd simulation

The crowd simulation shows how a Kumbh crowd would move through the station, where it gets crowded, and what to do about it. It runs in the 3D view. **It is a planning model, not live data.**

### Starting a simulation

Click **Simulation** in the top bar.

![Setting up a crowd simulation](guide/img/3d-sim.png)

1. **Area**: leave **Entire station** ticked, or tick the areas you want (for example one platform). Click a group name to tick its whole group.
2. **View on start**: **Auto** (best view), **Inside** (eye level) or **From above**.
3. **People walk**: **Slow** (elderly, families, heavy luggage), **Normal**, or **Fast** (hurrying for a train). You can change this while it runs.
4. **Crowd**: **Light** (everyday), **Moderate** (festival / Kumbh day) or **Heavy** (Kumbh peak, Amrit Snan). This fills in the numbers below.
5. **Numbers** (optional): change trains arriving and departing per hour, people entering per minute, people getting off each train, or the station capacity. **Reset to the … numbers** undoes your changes.
6. Click **Start simulation**. The app goes to 3D and the simulated clock starts. Simulated time runs ten times faster than real time.

Starting numbers at Nasik Road (the smaller stations are scaled down):

| Crowd | Trains per hour | People entering per minute | Getting off each train |
|---|---|---|---|
| Light | 6 | 15 | 250 |
| Moderate | 10 | 160 | 1600 |
| Heavy | 14 | 300 | 3000 |

The station capacity assumes 0.5 person per m² of platforms, bridges and halls — a planning assumption.

### While it runs

Open **Simulation** again for the **live controls**:

- **Entry at the gates**: **Hold entry** stops people coming in from outside; **Open the gates** lets them in again.
- **Extra crowded train**: pick a platform and click **Send** — a packed train arrives in about 4 minutes.
- **Holding areas** (Nasik Road): **Start holding people** keeps people arriving from the road in the holding areas; **Let people through** releases them in batches; **Hold again**.
- **Evacuate an area**: pick an area and click **Evacuate** (see [Evacuation](#evacuation)).
- **Breakdown or blockage**: pick a bridge, stair, lift, escalator or gate, choose **Breakdown** or **Blockage**, click **Report** — or **Random** to let the demo pick one (see [Breakdowns, blockages and diversions](#breakdowns-blockages-and-diversions)).
- **AI alerts (demo)**: tick **Automatic**, or pick a kind and click **Send** (see [AI analytics alerts](#ai-analytics-alerts-demo)).
- **Pause** / **Resume**, **Stop**, and **Apply changes** (after you change the area, crowd level, trains or view).

> **Tip:** The **Dashboard** button in the top bar shows all five stations and what to do, in one strip over the model. See [The command-centre dashboard](#the-command-centre-dashboard).

### The simulation panel

Click a counter (**Entered**, **Exited**, **Inside**, **Trains in / out**) or the **alerts bell** to open the panel on the right.

![The simulation panel, open on Alerts](guide/img/3d-alerts.png)

| Tab | Shows |
|---|---|
| **Alerts** | Crowd warnings as they happen: time, what and where, people, capacity, how full. Open faults and open AI alerts are listed above them, with their buttons |
| **Stations** | All five stations side by side (see [All five stations at a glance](#all-five-stations-at-a-glance)) |
| **Entries** | People coming in at each gate, and getting off trains |
| **Exits** | People going out at each gate, and boarding trains |
| **Inside** | Each area: room for, people, waiting time, how full — and people too close to the platform edge |
| **Flow** | People a minute on the bridges and at each entry and exit, both ways, and arriving along each road |
| **Trains** | Each train: time, type, status, people on board, getting off, boarding |

Rows marked *Show on the map* take you to that area. Panel buttons:

- **Print**: print the crowd report (or save it as PDF).
- **Eye**: the read-only crowd summary in a new window.
- The panel takes **half the screen**. The **enlarge** button (⤢) makes it the **full screen width**; click it again to go back to half.
- **Pin**: keep the panel open (even after a refresh). Click again to unpin.
- **×**: close.

Alert levels go from *info* to *busy*, *crowded* and *critical*. Examples are *Crowding*, *Over capacity*, *Stampede risk*, *Past the yellow line*, *Sudden rise*, *Two-way crowding*, *Long wait*, *Station 80% full*, *Entry held*, *Extra crowded train*, *Holding areas full*, *Breakdown*, *Blockage*, *Diversion in place*, *Evacuation started*, *Area clear* and *AI · Intrusion*.

While an evacuation runs, a red **Evacuating …** banner stays at the top of the panel on every tab, with **End evacuation**.

### The printable report and the crowd summary

- **Report** (print icon in the panel, or **Print report** on the dashboard): your browser's print window opens straight away — print it, or choose *Save as PDF*. The report has *At a glance*, the areas (with the most people too close to the platform edge), the busiest moment, *Flow now*, the evacuation, every breakdown and blockage with how long it took to put right, the AI alerts, *What to do now*, and all alerts with suggested actions.
- **Crowd summary** (the eye icon at the top of the side panel): a simple read-only page for decision makers, which also works on a phone. It shows any evacuation first, then the overall status (*Normal*, *Busy*, *Crowded*, *Over capacity*), people inside, coming in, going out, the next train, **all five stations**, *What to do now*, each area, breakdowns and blockages, AI alerts and the latest alerts. It follows the simulation running in your main window in the same browser — keep that window open and visible (it says *Not updating* otherwise).

### The yellow line

Every platform has a **yellow line 1.8 m from the edge**. Nobody should stand between it and the edge. The space behind the line is the safe space; once a platform holds more people than that space takes, the extra people end up **too close to the platform edge**.

- On the model, that strip glows **red** along the platform edge, with a tag such as *⚠ 1,657 too close to the edge*. It pulses faster, and the alert is **urgent** (red), while a train is coming in.
- An alert **Past the yellow line** appears, and *What to do now* puts *Clear the edge of …* first.
- The **Inside** tab shows *⚠ N too close to the edge* under each platform's *How full*.

Nothing shows while the platforms are clear. You do not need to switch anything on.

![People too close to the platform edge on a crowded platform](guide/img/3d-yellow-line.png)

### Breakdowns, blockages and diversions

Something stops working (a lift, an escalator, a gate, stairs, a whole bridge) or gets blocked (luggage, a fallen person, a jam). The app shows it, says the way round, and the crowd feels it: a closed bridge or stair takes away walking capacity; people meant for a closed gate use the others.

1. Open **Simulation** → **Breakdown or blockage**. Pick what, choose **Breakdown** or **Blockage**, and click **Report**. (**Random** lets the demo pick one.)
2. A **red ring** and a *⛔* tag appear on it on the model. The alert names the **camera that spotted it**, how much the bridges can still carry, and the **way round**.
3. In the panel's **Alerts** tab, **Open faults** lists it with three buttons:
   - **Show**: go to it on the model.
   - **Divert people**: send people the other way. A **green arched arrow** runs from the fault to the way round (*↪ Divert to FOB-3 · 112 m*) and the crowd gets much of the lost flow back.
   - **Put right**: it is repaired or cleared. The alert *Back in service* says how long it took.

![A blocked foot over bridge with a diversion in place](guide/img/3d-fault.png)

### Evacuation

Clear an area — a platform, the bridges, the halls, or the whole station.

1. Open **Simulation** → **Evacuate an area**, pick the area, click **Evacuate**.
2. Nobody goes in; trains for that area **wait outside**; for the halls or the whole station, **entry is held** at the gates. The people in it walk out by the **nearest open exits**.
3. On the model, **green exit routes** run from the area to those exits, each exit named, with a tag over the area: *EVACUATING … · people left · clear in about N min*.
4. The red banner in the panel counts down. When the area is empty it turns green (*✓ … is clear — took N min*) and an *Area clear* alert appears.
5. Click **End evacuation** when it is safe: trains and passengers move as normal again.

The first alert gives a range (for example *12–18 min*), because trains at other platforms keep using the same bridges; the countdown then follows how fast the area is really emptying.

![Evacuating Platform 2 / 3: exit routes and the countdown](guide/img/3d-evac.png)

### Camera view

See what any camera sees: click a camera, then **View** next to its ID in the camera card (from the 2D plan this switches to 3D). A panel opens from the right, half the screen wide and the full height (the model stays in view on the left). It shows, large, the view from that camera's own place and lens with the moving crowd in it and a CCTV-style overlay (camera ID, clock, recording dot); under it **where** the camera is, its **area**, **junction box** and **Cat-6E cable**, and the **cameras on the same pole** — the one showing is marked *Showing now*, the others have **View**.
- One thing at a time: while the camera view is open, the camera card closes (its details are in the panel); close the view and the card comes back.

- At the bottom: **Previous** / **Next** step through the other cameras in the same area (*Camera 2 of 25 in this area*); **Show on the model** takes the view to the camera; **×** or <kbd>Esc</kbd> closes it.
- The camera card is wider, with each camera on its own line and its **View** button.
- Dome and PTZ cameras sweep round slowly (a tour).

![A camera view (simulated, from the 3D model)](guide/img/3d-camera-view.png)

> **Note:** This is a **simulated view** rendered from the 3D model. In the real system, this window shows the camera's live video from the VMS.

### AI analytics alerts (demo)

The VMS and AI analytics will send alerts such as **Intrusion** (someone on the tracks), **Fallen person**, **Abandoned object**, **Watchlist match**, **Crowd density**, **Loitering**, **Vehicle in pedestrian area** and **Camera tampering**. The demo shows how they reach the command centre, each from a camera that would really raise it.

1. Open **Simulation** → **AI alerts (demo)**. Tick **Automatic** (one every few minutes), or pick a kind and click **Send**.
2. A **purple marker** appears at the camera on the model (*AI · Intrusion · NK-YD2-06B*), and *AI · …* in the alerts and the bell.
3. In the **Alerts** tab, **AI alerts** lists each one with **View camera** (opens its camera view) and **Done** (takes it off the model).

![An AI alert in the panel](guide/img/3d-ai.png)

> **Note:** These are **scripted demo events**, not real analytics. A watchlist match uses a generated demo profile — never a real person.

### All five stations at a glance

While a simulation runs at the station you are looking at, the **other four stations run the same crowd level** in the background, each on its own plan. You see them:

- on the **station line**, as a coloured dot for each station (see [Switching stations](#switching-stations-the-station-line));
- in the panel's **Stations** tab: for each station, how it is in a word and how many people are inside, its busiest place and what needs action. The line at the top says which station to **look at first**. Click a station to open its window (see [The station window](#the-station-window));
- on the dashboard and the crowd summary.

![The Stations tab: all five stations side by side](guide/img/stations-tab.png)

### The command-centre dashboard

Click **Dashboard** in the top bar (3D). A see-through strip opens under the top bar; the 3D model stays in view below it. If no simulation is running, a Kumbh day starts by itself — there is nothing to set up first.

There are no percentages on the strip — everything is said in words:

- **A card for each station**: how it is (*Comfortable*, *Busy*, *Crowded*, *Too crowded*) and **where** (*at Foot crossing*; *Room everywhere* when all is well), how many people are inside, and what needs action — for example *1 urgent alert*, *94 too close to the platform edge*, *2 breakdowns* — or *Nothing to do*. The station on the map is marked **Here**.
- **The open icon (↗) on each card**: click the card to open that station's own window (below).
- **What to do now** (right): only the things to do at this station, each with its button — **End** an evacuation, **Divert** / **Show** / **Put right** a breakdown, **View camera** / **Done** for a camera alert — and the first piece of advice.
- **The first card (Command centre)**: how many people are at the five stations, the simulated time, **Print report**, and **×** to close the strip.

Close it with **×** or <kbd>Esc</kbd>. Stopping the simulation closes it too.

![The dashboard strip over the 3D model](guide/img/dashboard.png)

#### The station window

One station from end to end, in a panel that opens from the right and takes half the screen (the model stays in view on the left), in parts under dividing lines:

| Part | Shows |
|---|---|
| The first line | How the station is in a word and where, how the station is as a whole — and anything urgent |
| **Right now** | People inside (and how many it has room for), coming in and going out a minute, the next train |
| **Each area** | Every platform, bridge and hall: people, room for, how it is (a bar and a word), how long people wait (and people too close to the platform edge) |
| Bridges | People a minute going to the platforms and leaving, and how busy the bridges are in a word (*moving freely*, *busy*, *very busy*, *jammed*) |
| **Breakdowns and camera alerts** | Anything out of order, and camera alerts still open (only when there are some) |
| **What to do** | The advice for that station |
| **Latest alerts** | Time, what, where, and what to do about it |

At the bottom: **Print report** for the station you are in, or **Open … in the model** for another station (its simulation starts again there). Close it with **×** or <kbd>Esc</kbd>.

![The station window for Kherwadi](guide/img/station-window.png)

## Full screen, theme and phones

- **Full screen**: the button at the top right (⤢). Click again or press <kbd>Esc</kbd> to leave. It is not shown on phones.
- **Light / Dark**: top right. The app always opens in Light.

![The Dark theme](guide/img/dark.png)

- **Phones and tablets**: the app adapts. Some labels are hidden to save space, the menu and all controls still work, and the station line shows short codes. In 3D the top bar takes two rows: menu, simulation, alerts and account on the first; Follow, 2D / 3D and Light / Dark on the second.

| 2D on a phone | 3D on a phone |
|---|---|
| ![The 2D plan on a phone](guide/img/phone.png) | ![The 3D view on a phone](guide/img/phone-3d.png) |

## Keyboard shortcuts

| Key | What it does | Where |
|---|---|---|
| <kbd>Esc</kbd> | Close the open window, card or menu; then deselect the camera; then leave the region | Everywhere |
| <kbd>Enter</kbd> | Sign in | Sign-in screen |
| Arrow keys | Move around | 3D |
| <kbd>Q</kbd> / <kbd>E</kbd> | Turn left / right | 3D |
| <kbd>R</kbd> / <kbd>F</kbd> | Tilt up / down | 3D |
| <kbd>+</kbd> / <kbd>−</kbd> | Zoom in / out | 3D |
| <kbd>0</kbd> | Whole station | 3D |
| <kbd>H</kbd> | Standard direction (Manmad end on the left) | 3D |
| <kbd>Space</kbd> | Pause / resume the Follow tour | 3D, during Follow |
| <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> | Walk and turn | 3D, in Street View |

Keys do nothing while you type in a box, or while the menu or Details window is open.

## Common questions

#### I clicked a station on the line and the screen reloaded. Is that right?
Yes. Each station opens fresh, in the same view (2D or 3D). The small train shows where you came from.

#### The 3D view is slow.
3D needs a reasonably modern computer. Close other heavy tabs, use full screen, and switch off **People** or **Heat map** if you do not need them. The 2D plan is always light.

#### I lost my place / too many things are highlighted.
Click **Reset** at the bottom. Everything goes back to the whole-station view.

#### The heat map shows no colours.
Zoom out a little — the colours are on the floors — or start a **Simulation** to create a crowd. The heat map is in 3D only.

#### The Flow arrows do not show.
Flow needs a running simulation. Start one from **Simulation** in the top bar.

#### Is the camera view live video?
No. It is drawn from the 3D model at the camera's position, to show what the camera will see. In the real system that window shows the live video from the VMS.

#### Are the AI alerts real?
No. They are scripted demo events, so the command-centre screens can be shown before the VMS and AI analytics are connected. A watchlist match never uses a real person.

#### The other stations say "Starting…".
They start a moment after the simulation does. If they stay like that, your browser may not support background workers; the station you are looking at still works.

#### The crowd summary says "Not updating".
It follows the simulation in your main window. Keep that window open and visible (not minimised); the summary picks up again by itself.

#### I clicked "Open ›" for another station and the simulation stopped.
Each station opens fresh. Start the simulation again there; the other four stations start with it.

#### I refreshed and my layers / highlight / simulation are gone.
These reset on a refresh by design. Your sign-in, station and 2D/3D view are kept.

#### How do I get the numbers into a report?
Menu → **Details** → **Export CSV** (spreadsheet) or **Print / PDF**. For all five stations on one page, open the **All Stations** tab → **Export PDF (1 sheet)** or **Export CSV**. For crowd results, use the print icon in the simulation panel.

#### Why do some numbers say "planned design"?
Nasik Road is based on the preliminary survey. Devlali, Odha, Kherwadi and Kasbe Sukene follow their site surveys of 09-12-2026: every bullet, dome and PTZ camera is one the survey lists, and the layout (platforms, FOBs, holding areas, parking, approaches) is drawn from the survey sketch, with positions to be confirmed at site. Only the 4K analytics cameras are a planned design.

#### I am on a shared computer.
Sign out when you finish (your initials at the top right → **Sign out**). The app otherwise keeps you signed in.

## Words used in the app

| Word | Meaning |
|---|---|
| **2D plan** | The map of the station seen from above |
| **3D digital twin** | The 3D model of the station you can move around in |
| **Region** | A part of the station: a platform, bridge, entry, holding area, yard |
| **PF** | Platform (PF-1 = Platform 1) |
| **FOB** | Foot over bridge (passenger bridge over the tracks) |
| **Bullet camera** | Fixed camera looking one way (Full HD) |
| **Dome camera** | Fixed camera in a dome, usually indoors or under a roof (Full HD) |
| **PTZ camera** | Pan-tilt-zoom camera that can turn and zoom (Full HD) |
| **4K analytics camera** | Ultra-HD camera for face recognition, left-object and crowd detection |
| **GI pole** | Galvanised iron pole carrying cameras |
| **JB** | Junction box: a small cabinet with a network switch feeding nearby cameras |
| **PoE switch** | The network switch in a junction box that also powers the cameras |
| **Cat-6E** | Network cable from a junction box to a camera |
| **OFC** | Optical fibre cable linking the junction boxes to the CCTV control room |
| **OFC joint** | A place where fibre cables are joined or branch off |
| **LIU** | Fibre termination box inside a junction box |
| **Coverage / field of view** | The area a camera can see |
| **Chainage** | Distance along the track from the station building, in metres |
| **Holding area** | A waiting area outside the station that controls how many people go in |
| **Stabling lines** | Tracks where trains are parked |
| **MEMU** | Electric local train (as on the station line) |
| **LOA, Sch-A** | The tender's Letter of Acceptance and its schedule of quantities |
| **Simulation** | A computer model of a crowd, for planning — not live data |
| **Yellow line** | The line 1.8 m from the platform edge; nobody should stand beyond it |
| **Too close to the platform edge** | People standing between the yellow line and the edge |
| **Room for** | How many people an area can hold comfortably (0.5 person per m², a planning figure) |
| **Urgent alert** | A warning that needs action now (shown in red) |
| **Breakdown / blockage** | Something out of order (a lift, escalator, gate, stairs, bridge) / something in the way |
| **Diversion** | Sending people another way round a breakdown or blockage |
| **Evacuation** | Clearing an area: nobody goes in, people leave by the nearest exits |
| **AI analytics alert** | An alert the video analytics would send (intrusion, fallen person…); a demo here |
| **VMS** | Video management system: records the cameras and shows their live video |
| **Dashboard** | The command-centre screen with all five stations and everything to act on |

## For the project team

These commands are for the people who run and update the app (in the project folder):

| Command | What it does |
|---|---|
| `npm run dev` | Start the app on this computer for development |
| `npm run build` | Build the app for publishing |
| `npm test` | Run the automatic checks |
| `npm run report` | Make the Nasik Road survey-update report (PDF) in `reports/` |
| `npm run guide:shots` | Retake this guide's screenshots (with `npm run dev` running) |
| `npm run guide` | Rebuild this guide as `docs/guide/User_Guide.pdf` |

> **Note:** Sign-in is a simple front-end gate for now. Before the app is opened to the public, it should be replaced by a proper server sign-in.
