<?php

// Serve the web-php snapshot; ?theme=dark renders it dark without JavaScript.
$html = file_get_contents(__DIR__ . '/index.html');

if (($_GET['theme'] ?? null) === 'dark') {
    $html = str_replace('<html xmlns="http://www.w3.org/1999/xhtml" lang="en">', '<html xmlns="http://www.w3.org/1999/xhtml" lang="en" class="dark">', $html);
}

echo $html;
