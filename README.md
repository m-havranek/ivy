# IVY

Webová hra na učenie klavíra. Paličky padajú na klávesy, ktoré máš stlačiť. Hrá sa na displeji alebo na skutočnom klavíri cez mikrofón.

Hra: https://m-havranek.github.io/ivy/

## Spustenie na počítači

```
python -m http.server 8770 --bind 127.0.0.1
```

Potom otvor http://localhost:8770. Testy spustíš cez `npm test` (treba Node.js).

Zvuk z mikrofónu aj nahraté súbory sa spracúvajú len v prehliadači. Postup sa ukladá v zariadení.
