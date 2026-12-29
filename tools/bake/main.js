import '@fontsource/baloo-da-2/800.css';
import * as map from './map.js'; import * as body from './body.js'; import * as valley from './valley.js'; import './lands.js';
await Promise.all(['ঢাকা abc', 'গরম চা'].map(t => document.fonts.load('800 80px "Baloo Da 2"', t)));
window.bake = { ...map, ...body, ...valley }; window.ready = true;
