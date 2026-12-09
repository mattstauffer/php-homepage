<?php

// Serve the web-php snapshot; ?theme=dark renders it dark without JavaScript.
$html = file_get_contents(__DIR__ . '/snapshot.html');

if (($_GET['theme'] ?? null) === 'dark') {
    $html = str_replace('<html xmlns="http://www.w3.org/1999/xhtml" lang="en">', '<html xmlns="http://www.w3.org/1999/xhtml" lang="en" class="dark">', $html);
}

// ?brand=old swaps our purple for php.net's current blue-purple (#4F5B93), in
// both themes. The tokens live in a cascade layer, so this unlayered rule wins
// over the light and dark values alike.
if (($_GET['brand'] ?? null) === 'old') {
    $style = <<<'HTML'
    <style>
        :root { --brand: #4f5b93; --brand-strong: #3f4977; }
    </style>

    HTML;

    $html = str_replace('</head>', $style . '</head>', $html);
}

echo $html;
