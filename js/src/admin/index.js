import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import { newYearFireworks } from '../common/fireworks';

const PREVIEW_SECONDS = 30;
let preview = null;

function stopPreview() {
  if (!preview) return;
  clearTimeout(preview.timer);
  window.removeEventListener('popstate', stopPreview);
  preview.fireworks.stop();
  preview.veil.remove();
  preview = null;
  m.redraw();
}

function startPreview() {
  stopPreview();
  // velo scuro per rendere visibili i fuochi sul pannello chiaro
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;background:rgba(8,12,28,.6);pointer-events:none;z-index:99984;';
  document.body.appendChild(veil);
  const fireworks = newYearFireworks({});
  window.DFEST_TEST_FIREWORKS(PREVIEW_SECONDS);
  preview = { veil, fireworks, timer: setTimeout(stopPreview, PREVIEW_SECONDS * 1000) };
  window.addEventListener('popstate', stopPreview);
}

const P = 'peopleinside-festive.';
const ID = 'peopleinside-festive-decorations';

const EVENTS = {
  natale: 'Natale (1 – 27 dic)',
  capodanno: 'Capodanno (28 dic – 6 gen)',
  halloween: 'Halloween (20 ott – 2 nov)',
  sanvalentino: 'San Valentino (7 – 14 feb)',
  pride: 'Pride (1 – 30 giu)',
  carnevale: 'Carnevale (giovedì – martedì grasso)',
  festadonna: 'Festa della donna (6 – 8 mar)',
  pasqua: 'Pasqua (settimana prima – lunedì dell’Angelo)',
  festamamma: 'Festa della mamma (settimana della 2ª domenica di maggio)',
  primavera: 'Stagione: Primavera (20 mar – 20 giu)',
  estate: 'Stagione: Estate (21 giu – 22 set)',
  autunno: 'Stagione: Autunno (23 set – 30 nov)',
  inverno: 'Stagione: Inverno (1 dic – 19 mar)',
  cuori: 'Tema di riserva: Fiori e cuori',
};

const THEMES = {
  auto: 'Automatico (in base alla data e agli eventi abilitati)',
  natale: 'Natale', capodanno: 'Capodanno', halloween: 'Halloween', carnevale: 'Carnevale',
  sanvalentino: 'San Valentino', festadonna: 'Festa della donna', pasqua: 'Pasqua', festamamma: 'Festa della mamma',
  pride: 'Pride', primavera: 'Primavera', estate: 'Estate', autunno: 'Autunno', inverno: 'Inverno', cuori: 'Fiori e cuori',
};

const DEFAULT_ON_EVENTS = [
  'natale',
  'halloween',
  'capodanno',
  'sanvalentino',
  'pride',
  'primavera',
  'estate',
  'autunno',
  'inverno',
];

app.initializers.add(ID, () => {
  const reg = app.registry || app.extensionData;
  const ext = reg.for(ID);
  const bool = (k, label, help, def = false) =>
    ext.registerSetting({ setting: P + k, type: 'boolean', label, help, default: def });
  const text = (k, label, help, def = '') =>
    ext.registerSetting({ setting: P + k, type: 'text', label, help, default: def });
  const num = (k, label, min, max, help, def = 0) =>
    ext.registerSetting({ setting: P + k, type: 'number', label, help, min, max, default: def });
  const select = (k, label, options, help, def = '') =>
    ext.registerSetting({ setting: P + k, type: 'select', label, options, help, default: def });

  bool('enabled', 'Decorazioni attive', 'Interruttore generale.', true);
  select('theme', 'Tema', THEMES, 'Con “Automatico” il tema dipende dalla data e dagli eventi spuntati qui sotto.', 'auto');
  text('timezone', 'Fuso orario', 'Es. Europe/Rome', 'Europe/Rome');

  Object.keys(EVENTS).forEach((k) =>
    bool('ev_' + k, EVENTS[k], undefined, DEFAULT_ON_EVENTS.includes(k))
  );

  bool('heading', 'Emoji ai lati del titolo', undefined, true);
  text('heading_sel', 'Selettore titolo', 'Predefinito: .Hero-title (titolo della welcome hero in homepage)', '.Hero-title');
  bool('logo', 'Emoji sul logo', undefined, true);
  text('logo_sel', 'Selettore logo', 'Predefinito: .Header-title a', '.Header-title a');
  bool('menu', 'Festone sotto l’header ed emoji sulle voci del menù', undefined, true);
  text('menu_host', 'Selettore contenitore festone', 'Predefinito: #header', '#header');
  text('menu_items_sel', 'Selettore voci del menù', 'Predefinito: .sideNav li > a', '.sideNav li > a');

  select('effect', 'Comportamento effetti', {
    auto: 'Automatico (secondo i periodi sotto)',
    christmas: 'Sempre decorazioni natalizie (neve + cappelli + ghirlanda)',
    snow: 'Sempre solo neve',
    fireflies: 'Sempre solo lucciole',
    none: 'Nessun effetto',
  }, undefined, 'auto');
  text('xmas_start', 'Periodo natalizio: dal (GG/MM)', 'Neve + cappelli sugli avatar + ghirlanda. Sostituisce la neve normale.', '01/12');
  text('xmas_end', 'Periodo natalizio: al (GG/MM)', undefined, '06/01');
  bool('xmas_hats', 'Cappelli natalizi sugli avatar', undefined, true);
  text('snow_start', 'Solo neve: dal (GG/MM)', 'Fuori dal periodo natalizio.', '25/10');
  text('snow_end', 'Solo neve: al (GG/MM)', undefined, '07/01');
  num('snow_count', 'Fiocchi iniziali', 1, 500, undefined, 140);
  num('snow_max', 'Fiocchi massimi', 1, 800, undefined, 180);
  bool('snow_edges', 'Neve solo ai bordi della pagina', 'Se attivo, la neve cade solo lungo le fasce laterali sinistra e destra dello schermo lasciando libero il centro.', false);
  text('ff_start', 'Lucciole: dal (GG/MM)', undefined, '08/01');
  text('ff_end', 'Lucciole: al (GG/MM)', undefined, '24/10');
  num('ff_count', 'Numero di lucciole', 1, 100, undefined, 20);
  num('ff_speed', 'Velocità lucciole', 1, 10, undefined, 3);
  select('ff_mode', 'Lucciole: modalità', {
    always: 'Sempre visibili',
    first: 'Solo i primi 60 s della sessione, poi il pulsante lampeggia',
  }, undefined, 'always');
  bool('ff_edges', 'Lucciole solo ai bordi della pagina', 'Se attivo, le lucciole compaiono solo lungo le fasce laterali sinistra e destra dello schermo lasciando libero il centro.', false);
  num('edges_width', 'Solo ai bordi: larghezza fascia (% per lato)', 5, 40, 'Percentuale dello schermo occupata su ciascun lato quando è attiva l’opzione “Solo ai bordi della pagina” (da 5 a 40).', 18);
  bool('avoid_videos', 'Non coprire i video', 'La neve si accumula sopra i video e scivola dai lati; le lucciole restano intorno alla cornice.', true);
  bool('avoid_videos_user', 'Permetti ai visitatori di disattivare «Non coprire i video»', 'Se disattivato, il pop up visitatore nasconde l’opzione e viene sempre applicata la scelta dell’amministratore.', true);
  bool('mouse_fx', 'Reazione al mouse', 'Interruttore principale: se disattivato, l’interazione con il mouse viene disabilitata anche per tutti i visitatori (e rimossa dal pop up).', true);
  bool('mouse_click_fx', 'Effetto al clic (lento e dolce)', 'Se disattivato, neve e lucciole reagiscono solo al passaggio del mouse e mai al clic.', true);
  select('snow_mouse_mode', 'Effetto mouse sulla neve', {
    repel: 'Scansa / Scia di vento e paletta (predefinito)',
    shatter: 'Frantuma in polvere magica (dissolvenza dolce al passaggio e al clic)',
    attract: 'Vortice magnetico (i fiocchi ruotano intorno al cursore)',
    burst: 'Brezza morbida al clic (aria lieve al passaggio)',
    sparkle: 'Scia di brina luminosa (scia fredda brillante)',
    none: 'Nessuna interazione per la neve',
  }, 'Vale quando “Reazione al mouse” è attiva.', 'repel');
  select('ff_mouse_mode', 'Effetto mouse sulle lucciole', {
    flee: 'Scappano dal cursore (predefinito, max 3 si posano)',
    attract: 'Si avvicinano al cursore',
    orbit: 'Danzano in orbita intorno al cursore',
    curious_click: 'Curiose al passaggio, scappano al clic',
    trail: 'Scia luminosa dietro il cursore',
    none: 'Nessuna interazione per le lucciole',
  }, 'Vale quando “Reazione al mouse” è attiva.', 'flee');
  num('snow_accum', 'Accumulo neve (%)', 0, 300, 'Altezza della neve su fondo pagina, video e bottoni. 0 = nessun accumulo, 100 = predefinito, 300 = abbondante.', 100);
  select('snow_tint', 'Tinta della neve', {
    white: 'Bianco classico',
    soft_blue: 'Azzurro ghiaccio rilassante',
    auto_dark: 'Automatico (azzurro ghiaccio solo in dark mode)',
  }, undefined, 'white');
  bool('snow_instant', 'Neve già presente al caricamento', 'I fiocchi compaiono subito su tutta la pagina.', false);
  bool('ff_instant', 'Lucciole già presenti al caricamento', 'Le lucciole sono visibili subito, senza comparire una alla volta.', false);
  bool('fx_toggle', 'Mostra i pulsanti ON/OFF di neve e lucciole', undefined, true);
  bool('fx_panel', 'Pop up con le opzioni per i visitatori', 'Al clic sui pulsanti si apre un menù con intensità, modalità solo ai bordi, stop e ripristino impostazioni predefinite. Se disattivato, i pulsanti commutano sempre direttamente l’effetto.', true);
  bool('anim_emoji', 'Animazione emoticon (titolo e festoni)', 'Dondolio delle emoji ai lati del titolo e dei festoni. Se disattivata le emoji restano ferme e ai visitatori non viene proposta l’opzione per fermarle.', true);
  bool('anim_logo', 'Animazione emoji sul logo', 'Piccolo movimento dell’emoji accanto al logo. Se disattivata resta ferma e ai visitatori non viene proposta l’opzione per fermarla.', true);

  bool('newyear_fireworks', 'Fuochi d’artificio di Capodanno (00:00–01:00 del 1° gennaio)', 'Per un’ora dalla mezzanotte del 31 dicembre (ora locale del visitatore) compaiono fuochi d’artificio leggeri e ogni tanto il nuovo anno in scintille dorate.', true);
  ext.registerSetting(() => (
    <div className="Form-group">
      <Button className="Button" onclick={() => (preview ? stopPreview() : startPreview())}>
        {preview ? 'Ferma anteprima fuochi' : '🎆 Avvia Anteprima Fuochi'}
      </Button>
    </div>
  ));

  ext.registerSetting({
    setting: P + 'custom_css',
    type: 'textarea',
    label: 'CSS personalizzato',
    help: 'Aggiunto in coda agli stili del plugin.',
  });
});
