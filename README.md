# Decorazioni Festive per Flarum 2.x

Porting del plugin WordPress "Decorazioni Festive".

## Installazione

    composer require peopleinside/festive-decorations
    php flarum cache:clear

# Decorazioni Festive per Flarum 2.x

Porting dell'omonimo plugin WordPress "Decorazioni Festive", adattato per l'ecosistema Flarum.

⚠️ Disclaimer
This software is provided "AS IS", without any warranty. While it has been tested and reasonable efforts are made to ensure security and reliability, no guarantees are provided. As an open project, anyone may contribute or report issues, but this does not imply endorsement or liability from the maintainers.
You use this software entirely at your own risk. The authors and contributors are not liable for any damages, data loss, or unexpected behavior resulting from its use, modification, or distribution. Always review and test the code independently before deploying it in critical or production environments.

Abilita l'estensione dal pannello admin e configurala dalla sua pagina impostazioni.

## Come funzionano gli effetti (modalità Automatico)
1. Periodo natalizio (default 01/12 – 06/01): neve + cappelli sugli avatar + ghirlanda SVG nell'header (il tuo script natalizio). Sostituisce la neve normale.
2. Fuori dal Natale, nel periodo neve (default 25/10 – 07/01): solo neve (CANVAS NEVE).
3. Periodo lucciole (default 08/01 – 24/10): script lucciole.
Titolo, logo, menù e festone emoji seguono il tema del giorno (festività/stagioni), come nel plugin WordPress.

## Pop up opzioni visitatori

Cliccando sui pulsanti ON/OFF si apre un menù per fermare neve, lucciole e animazioni, ma solo se c'è più di una scelta. Con la sola neve o le sole lucciole (senza decorazioni attive) il pulsante attiva/disattiva direttamente l'effetto. Dalle impostazioni dell'estensione («Pop up opzioni per i visitatori») il menù può essere disattivato del tutto.
