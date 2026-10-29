# Demo food photos (optional, local only)

Drop real food photos here to replace the no-photo placeholders in the local demo, then run:

```bash
npm run seed:photos
```

Name each file after a seeded menu item, in lowercase with `-` for spaces:

| menu item           | file name                 |
| ------------------- | ------------------------- |
| Nasi Ayam Geprek    | `nasi-ayam-geprek.jpg`    |
| Nasi Goreng Spesial | `nasi-goreng-spesial.jpg` |
| Mie Ayam            | `mie-ayam.jpg`            |
| Gado-gado           | `gado-gado.jpg`           |
| Nasi Rendang        | `nasi-rendang.jpg`        |
| Soto Ayam           | `soto-ayam.jpg`           |
| Bakso Urat          | `bakso-urat.jpg`          |

`.jpg`, `.jpeg`, `.png` and `.webp` work, up to 2 MB each. Use photos you are allowed to use;
the script never downloads anything. Run it again after `npm run demo:reset` (a reset clears
storage objects' references from the database).
