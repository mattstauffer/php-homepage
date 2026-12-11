<?php

// Serve a web-php snapshot (snapshot.html, or pages/NAME.html for the other
// pages, which NAME.php includes this file to serve); ?theme=dark renders it
// dark without JavaScript. ?variant=NAME serves the copy in variants/NAME/
// instead, when it has one.
$page ??= 'snapshot.html';
$variant = $_GET['variant'] ?? null;
$snapshot = is_string($variant) && preg_match('/^[a-z0-9-]+$/', $variant) && is_file(__DIR__ . "/variants/$variant/$page")
    ? __DIR__ . "/variants/$variant/$page"
    : __DIR__ . "/$page";

$html = file_get_contents($snapshot);

if (($_GET['theme'] ?? null) === 'dark') {
    $html = str_replace('<html xmlns="http://www.w3.org/1999/xhtml" lang="en">', '<html xmlns="http://www.w3.org/1999/xhtml" lang="en" class="dark">', $html);
}

// ?brand=old swaps our purple for php.net's current blue-purple (#4F5B93), in
// both themes. The tokens live in a cascade layer, so this unlayered rule wins
// over the light and dark values alike; the hover, text and tint tokens derive
// from --accent, so they follow.
if (($_GET['brand'] ?? null) === 'old') {
    $style = <<<'HTML'
    <style>
        :root { --accent: #4f5b93; }
    </style>

    HTML;

    $html = str_replace('</head>', $style . '</head>', $html);
}

// Keep ?variant, ?brand and ?theme on the links between the snapshotted pages,
// so navigating doesn't drop back to the main snapshot.
$params = array_intersect_key($_GET, array_flip(['variant', 'brand', 'theme']));
$params = array_filter($params, 'is_string');

if ($params) {
    $query = htmlspecialchars(http_build_query($params));
    $html = preg_replace_callback(
        '#href="/((?:downloads|get-involved|support)\.php)?(?:\?([^"\#]*))?(\#[^"]*)?"#',
        fn ($m) => 'href="/' . ($m[1] ?? '') . '?' . (($m[2] ?? '') !== '' ? $m[2] . '&amp;' : '') . $query . ($m[3] ?? '') . '"',
        $html,
    );
}

echo $html;
