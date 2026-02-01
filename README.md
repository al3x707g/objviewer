# 3D Viewer

A simple JavaScript app to render `.obj` files. To run it, simply open
the HTML file in your browser.

There is no support for textures and only face outlines are rendered.

By default, a cube is loaded into the buffer.
![Image of the default cube](/media/cube.png)

To upload a model, use the file input at the very top of the document.
Beware that this viewer does not use WebGL and renders models using only
CPU.
![Image of a fish model](/media/fish.png)