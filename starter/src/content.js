// content.js - every word, price and colour on the page. A client can edit this file without touching the 3D.
export const BRAND = { name: 'Shaam', note: 'Shaam is an imagined furniture house. The price is a sample.' };

// How the visitor gets from stop to stop.
//   'steps'   a button, an arrow key or a turn of the mouse wheel walks to the next stop
//   'scroll'  the page scrolls, and scrolling moves the camera, like a film you wind by hand
export const WALK = 'steps';
export const HINTS = { drag: 'Drag to look around', scroll: 'Scroll to walk on' };

// one entry per camera stop: title, one line of text, and what the buttons do
//   to: name of a stop, or 'order' to open the order link. main: the filled button.
export const PAGES = {
  house: {
    tab: 'House',
    title: 'One room, one chair, one evening',
    line: 'Shaam shows a single piece at a time, in the light it was made for.',
    buttons: [{ label: 'Come inside', to: 'room', main: true }],
  },
  room: {
    tab: 'Room',
    title: 'The evening room',
    line: 'Concrete, oak and stone, open to the garden on two sides.',
    buttons: [
      { label: 'See the chair', to: 'chair', main: true },
      { label: 'Sit by the window', to: 'window' },
    ],
  },
  chair: {
    tab: 'Chair',
    title: 'Shaam lounge chair',
    line: 'A bent oak shell with a ribbed pad, on brass feet. The footstool comes with it.',
    colours: true,
    buttons: [
      { label: 'Order on WhatsApp', to: 'order', main: true },
      { label: 'Sit by the window', to: 'window' },
    ],
  },
  window: {
    tab: 'Window',
    title: 'Stay for the last light',
    line: 'The day bed looks west. Switch to night and watch the room take over from the sky.',
    buttons: [
      { label: 'Back to the chair', to: 'chair', main: true },
      { label: 'Step outside', to: 'house' },
    ],
  },
};

export const PRODUCT = {
  price: 'Rs 185,000',
  unit: 'with footstool',
  colours: [
    { name: 'Mitti', hex: '#a24c28' },
    { name: 'Zaitoon', hex: '#5a6231' },
    { name: 'Neelam', hex: '#1f406d' },
    { name: 'Rait', hex: '#bd9a6c' },
  ],
  // {colour} is replaced by the name of the chosen colour. Put the shop's number here, digits only, with country code.
  whatsapp: { number: '', text: 'Salam! I would like to order the Shaam lounge chair in {colour}.' },
};
