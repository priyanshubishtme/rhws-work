<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in · RWHS</title><link rel="icon" href="/mark.svg">
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/access.css"><script defer src="/signin.js"></script>
</head>
<body class="welcome">
<main class="entry">
<div class="brand"><img src="/mark.svg" width="41" height="41" alt="">RWHS</div>
<h1>Photo library</h1>
<p class="muted">Enter your project password to open the library.</p>
<form id="access" method="post" action="/auth/login">
<label for="password">Project password</label>
<div class="passbox"><input id="password" type="password" name="password" autocomplete="current-password" required maxlength="128" autofocus>
<button type="button" id="reveal" aria-controls="password">Show</button></div>
<button class="primary" id="enter" type="submit">Open library</button>
<p id="status" role="alert"></p>
</form>
<div class="tip">Your password determines whether you can preview or download files.</div>
</main></body></html>
