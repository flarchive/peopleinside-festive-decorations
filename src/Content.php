<?php

namespace PeopleInside\FestiveDecorations;

use DateTimeImmutable;
use DateTimeZone;
use Flarum\Frontend\Document;
use Flarum\Settings\SettingsRepositoryInterface;
use Symfony\Contracts\Translation\TranslatorInterface;
use Psr\Http\Message\ServerRequestInterface;

class Content
{
    public function __construct(protected SettingsRepositoryInterface $settings, protected TranslatorInterface $translator)
    {
    }

    private function load(): array
    {
        $defaults = Decor::defaults();
        $booleanKeys = Decor::booleanKeys();
        $o = [];
        foreach ($defaults as $k => $d) {
            $v = $this->settings->get(Decor::P . $k);
            if (in_array($k, $booleanKeys, true)) {
                // If setting was never stored in DB, fallback to default.
                // If stored in DB, '', '0', 0, false all represent disabled (false).
                if ($v === null) {
                    $o[$k] = $d;
                } else {
                    $o[$k] = self::b($v) ? '1' : '0';
                }
            } else {
                $o[$k] = ($v === null || ($v === '' && $k !== 'custom_css')) ? $d : $v;
            }
        }
        return $o;
    }

    private static function b($v): bool
    {
        return in_array($v, [1, '1', true, 'true'], true);
    }

    private static function sel($v): string
    {
        return trim(str_replace(['{', '}', '<', ';', '\\', '/*', '*/'], '', strip_tags((string) $v)));
    }

    private static function n($v, int $min, int $max): int
    {
        return max($min, min($max, abs((int) $v)));
    }

    private static function pick($v, array $allowed): string
    {
        return in_array($v, $allowed, true) ? $v : $allowed[0];
    }

    public function __invoke(Document $document, ServerRequestInterface $request): void
    {
        $o = $this->load();
        if (! self::b($o['enabled'])) {
            return;
        }

        try {
            $tz = new DateTimeZone($o['timezone']);
        } catch (\Exception $e) {
            $tz = new DateTimeZone('Europe/Rome');
        }
        $today = new DateTimeImmutable('today', $tz);
        $md = Decor::md($today);

        $themes = Decor::themes();
        $enabled = array_values(array_filter(Decor::eventKeys(), fn ($k) => self::b($o['ev_' . $k])));
        $key = $o['theme'] === 'auto'
            ? Decor::themeForToday($today, $enabled)
            : (isset($themes[$o['theme']]) ? $o['theme'] : null);
        $t = $key ? $themes[$key] : null;
        $accent = $t ? $t['accent'] : '#e91e63';

        /* Effetti: Natale > Neve > Lucciole */
        $effect = $o['effect'];
        $xmas = $snow = $ff = false;
        if ($effect === 'auto') {
            // Natale: sostituisce la neve normale nel periodo natalizio
            $xmas = Decor::inRange($md, Decor::parseMd($o['xmas_start'], 1, 12), Decor::parseMd($o['xmas_end'], 6, 1));

            // Neve: nel periodo neve fuori dal periodo natalizio
            $snow = ! $xmas && Decor::inRange($md, Decor::parseMd($o['snow_start'], 25, 10), Decor::parseMd($o['snow_end'], 7, 1));

            // Lucciole: nel periodo lucciole fuori dal periodo neve e natalizio
            $ff = ! $xmas && ! $snow && Decor::inRange($md, Decor::parseMd($o['ff_start'], 8, 1), Decor::parseMd($o['ff_end'], 24, 10));
        } elseif ($effect === 'christmas') {
            $xmas = true;
        } elseif ($effect === 'snow') {
            $snow = true;
        } elseif ($effect === 'fireflies') {
            $ff = true;
        }

        // Se nessun tema ed effetto è attivo e non c'è CSS personalizzato, non iniettare nulla
        if (! $t && ! $xmas && ! $snow && ! $ff && ! self::b($o['newyear_fireworks']) && trim($o['custom_css']) === '') {
            return;
        }

        $config = [
            'enabled'      => true,
            'theme' => $t ? [
                'emojis'    => array_values(array_filter(explode(' ', $t['strip']))),
                'mark'      => $t['menu'],
                'logoEmoji' => $t['logo'][0],
                'logoPos'   => $t['logo'][1],
            ] : null,
            'heading'      => self::b($o['heading']),
            'headingSel'   => self::sel($o['heading_sel']),
            'logo'         => self::b($o['logo']),
            'logoSel'      => self::sel($o['logo_sel']),
            'menu'         => self::b($o['menu']),
            'menuHost'     => self::sel($o['menu_host']),
            'menuItemsSel' => self::sel($o['menu_items_sel']),
            'christmas'    => $xmas,
            'snow'         => ($snow || $xmas) ? (function () use ($o): array {
                $snowCount = self::n($o['snow_count'], 1, 500);
                return [
                    'initial'    => $snowCount,
                    'max'        => max($snowCount, self::n($o['snow_max'], 1, 800)),
                    'edges'      => self::b($o['snow_edges']),
                    'edgesWidth' => self::n($o['edges_width'], 5, 40),
                    'accum'      => self::n($o['snow_accum'], 0, 300),
                    'tint'       => self::pick($o['snow_tint'], ['white', 'soft_blue', 'auto_dark']),
                    'mouseMode'  => self::pick($o['snow_mouse_mode'], ['repel', 'shatter', 'attract', 'burst', 'sparkle', 'none']),
                    'instant'    => self::b($o['snow_instant']),
                ];
            })() : null,
            'hats'         => ($xmas && self::b($o['xmas_hats'])),
            'ff'           => $ff ? [
                'count'      => self::n($o['ff_count'], 1, 100),
                'max'        => 100,
                'speed'      => self::n($o['ff_speed'], 1, 10),
                'mode'       => $o['ff_mode'] === 'first' ? 'first' : 'always',
                'edges'      => self::b($o['ff_edges']),
                'edgesWidth' => self::n($o['edges_width'], 5, 40),
                'mouseMode'  => self::pick($o['ff_mouse_mode'], ['flee', 'attract', 'orbit', 'curious_click', 'trail', 'none']),
                'instant'    => self::b($o['ff_instant']),
            ] : null,
            'avoidVideos'  => self::b($o['avoid_videos']),
            'avoidVideosUser' => self::b($o['avoid_videos_user']),
            'mouseFx'      => self::b($o['mouse_fx']),
            'mouseClickFx' => self::b($o['mouse_click_fx']),
            'newyearFireworks' => self::b($o['newyear_fireworks']),
            'fxToggle'     => self::b($o['fx_toggle']),
            'fxPanel'      => self::b($o['fx_panel']),
            'animEmoji'    => self::b($o['anim_emoji']),
            'animLogo'     => self::b($o['anim_logo']),
            'i18n'         => $this->strings(),
        ];

        /* CSS dinamico (solo variabili e custom CSS - gli stili statici sono compilati in forum.less) */
        $css = ':root{--dfest-accent:' . $accent . ';}';
        if ($t) {
            $q = fn ($e) => 'content:"' . $e . '";content:"' . $e . '" / "";';
            $css .= '.dfest-h1::before{' . $q($t['title'][0]) . 'display:inline-block;margin-right:.35em;transform-origin:50% 90%;}';
            $css .= '.dfest-h1::after{' . $q($t['title'][1]) . 'display:inline-block;margin-left:.35em;transform-origin:50% 90%;}';
        }
        if (! self::b($o['anim_emoji'])) {
            $css .= '.dfest-h1::before,.dfest-h1::after,.dfest-garland span{animation:none!important;}';
        }
        if (! self::b($o['anim_logo'])) {
            $css .= '.dfest-badge{animation:none!important;}';
        }
        $css .= 'body.dfest-stop-emoji .dfest-h1::before,body.dfest-stop-emoji .dfest-h1::after,body.dfest-stop-emoji .dfest-garland span{animation:none!important;}body.dfest-stop-logo .dfest-badge{animation:none!important;}';
        $css .= '#dfestFxPanel{position:fixed;z-index:100000;box-sizing:border-box;width:300px;max-width:calc(100vw - 16px);max-height:calc(100vh - 60px);overflow-y:auto;padding:12px 14px;background:#fff;color:#222;border:1px solid rgba(0,0,0,.15);border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.25);font:13px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:left;color-scheme:light;}'
            . '#dfestFxPanel .dfest-fxp-title{display:flex;justify-content:space-between;align-items:center;font-weight:600;margin:0 0 8px;}'
            . '#dfestFxPanel .dfest-fxp-close{background:none;border:0;box-shadow:none;cursor:pointer;font-size:18px;line-height:1;padding:2px 6px;color:#555;}'
            . '#dfestFxPanel label{display:flex;gap:8px;align-items:flex-start;margin:0 0 8px;cursor:pointer;font-weight:normal;color:inherit;}'
            . '#dfestFxPanel input[type=checkbox]{margin:2px 0 0;flex:none;-webkit-appearance:auto!important;appearance:auto!important;accent-color:auto!important;}'
            . '#dfestFxPanel .dfest-fxp-section{margin:0 0 10px;padding:0 0 8px;border-bottom:1px solid rgba(128,128,128,.22);}'
            . '#dfestFxPanel .dfest-fxp-ctrl{margin:2px 0 4px 22px;}'
            . '#dfestFxPanel .dfest-fxp-ctrl.is-disabled{opacity:.48;}'
            . '#dfestFxPanel .dfest-fxp-ctrl-head{display:flex;justify-content:space-between;align-items:center;gap:6px;margin:0 0 5px;font-size:12px;}'
            . '#dfestFxPanel .dfest-fxp-val{background:none;border:0;box-shadow:none;padding:0 3px;margin:0;font:11.5px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#555;cursor:pointer;border-radius:4px;white-space:nowrap;}'
            . '#dfestFxPanel .dfest-fxp-val:hover:not(:disabled){background:rgba(128,128,128,.12);color:#222;}'
            . '#dfestFxPanel .dfest-fxp-val.is-custom{color:#222;font-weight:600;}'
            . '#dfestFxPanel .dfest-fxp-val:disabled{cursor:default;}'
            . '#dfestFxPanel .dfest-fxp-slider-row{display:flex;align-items:center;gap:6px;margin:0 0 6px;}'
            . '#dfestFxPanel .dfest-fxp-step{display:flex;align-items:center;gap:6px;width:100%;}'
            . '#dfestFxPanel .dfest-fxp-step button{flex:none;width:24px;height:24px;padding:0;margin:0;display:inline-flex;align-items:center;justify-content:center;font:15px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#333;background:rgba(128,128,128,.12);border:1px solid rgba(128,128,128,.3);border-radius:6px;box-shadow:none;cursor:pointer;}'
            . '#dfestFxPanel .dfest-fxp-step button:hover:not(:disabled){background:rgba(128,128,128,.22);}'
            . '#dfestFxPanel .dfest-fxp-step button:disabled{cursor:default;}'
            . '#dfestFxPanel .dfest-fxp-range-wrap{position:relative;flex:1 1 auto;display:flex;align-items:center;height:22px;}'
            . '#dfestFxPanel .dfest-fxp-tick{position:absolute;top:2px;bottom:2px;width:2px;margin-left:-1px;background:rgba(0,0,0,.35);border-radius:1px;pointer-events:none;z-index:1;}'
            . '#dfestFxPanel .dfest-fxp-range{position:relative;z-index:2;width:100%;margin:0;padding:0;-webkit-appearance:auto!important;appearance:auto!important;display:block;height:20px;min-width:0;opacity:1;background:transparent;cursor:pointer;accent-color:#555!important;}'
            . '#dfestFxPanel .dfest-fxp-tick{position:absolute;top:2px;bottom:2px;width:2px;margin-left:-1px;background:rgba(128,128,128,.6);pointer-events:none;}'
            . '#dfestFxPanel .dfest-fxp-range:disabled{cursor:default;}'
            . '#dfestFxPanel .dfest-fxp-sub{margin:4px 0 0;font-size:12px;}'
            . '#dfestFxPanel .dfest-fxp-reset{display:block;width:100%;margin:8px 0 0;padding:6px 10px;font:12px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#444;background:rgba(128,128,128,.1);border:1px solid rgba(128,128,128,.3);border-radius:6px;box-shadow:none;cursor:pointer;text-align:center;}'
            . '#dfestFxPanel .dfest-fxp-reset:hover{background:rgba(128,128,128,.18);color:#111;}'
            . '#toggleSnow,#magicToggle{cursor:pointer;}'
            . '#dfestFxPanel.dfest-dark{color-scheme:dark;background:#1f2329;color:#e8eaed;border-color:rgba(255,255,255,.18);box-shadow:0 6px 24px rgba(0,0,0,.6);}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-close{color:#b8bdc4;}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-close:hover,#dfestFxPanel.dfest-dark .dfest-fxp-close:focus{color:#fff;}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-section{border-bottom-color:rgba(255,255,255,.14);}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-val{color:#b8bdc4;}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-val:hover:not(:disabled){background:rgba(255,255,255,.1);color:#fff;}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-val.is-custom{color:#f1f3f4;}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-step button{color:#e8eaed;background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.22);}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-step button:hover:not(:disabled){background:rgba(255,255,255,.18);}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-tick{background:rgba(255,255,255,.45);}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-reset{color:#d8dce2;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.22);}'
            . '#dfestFxPanel.dfest-dark .dfest-fxp-reset:hover{background:rgba(255,255,255,.16);color:#fff;}';
        $css .= '@media (prefers-reduced-motion:reduce){#dfestFireworks{display:none;}}';
        if (! self::b($o['fx_toggle'])) {
            $css .= '#toggleSnow,#magicToggle{display:none!important;}';
        }
        if ($o['custom_css'] !== '') {
            $css .= "\n" . str_replace('<', '\\3C ', strip_tags($o['custom_css']));
        }
        $document->head[] = '<style id="dfest-dynamic-css">' . $css . '</style>';

        /* Configurazione dinamica iniettata nell\'head (il JS statico è servito da forum.js) */
        $js = 'window.DFEST=' . json_encode($config, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) . ';';
        if ($xmas) {
            $js .= 'document.documentElement.classList.add("dfest-xmas");';
        }
        $document->head[] = '<script id="dfest-config">' . $js . '</script>';
    }

    /** Testi del pannello visitatore, nella lingua del forum (locale/*.yml) */
    private function strings(): array
    {
        $out = [];
        foreach ([
            'panelTitle', 'close', 'toggleTitle', 'stopSnow', 'stopFf',
            'stopEmoji', 'stopLogo', 'snowAria', 'ffAria',
            'snowAmount', 'ffAmount', 'lessSnowAria', 'moreSnowAria',
            'lessFfAria', 'moreFfAria', 'resetAmountTitle', 'edgesOnly', 'resetAll',
            'avoidVideosSnow', 'avoidVideosFf', 'avoidVideosBoth', 'mouseFxSnow', 'mouseFxFf', 'mouseFxBoth',
            'avoidVideos', 'mouseFx', 'mouseFxSnowRepel', 'mouseFxSnowShatter', 'mouseFxSnowAttract', 'mouseFxSnowBurst', 'mouseFxSnowSparkle', 'mouseFxFfFlee', 'mouseFxFfAttract', 'mouseFxFfOrbit', 'mouseFxFfCurious', 'mouseFxFfTrail',
        ] as $k) {
            $out[$k] = $this->translator->trans('peopleinside-festive.forum.' . $k);
        }
        return $out;
    }
}
