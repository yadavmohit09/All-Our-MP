# District directory data

Updated 10 December 2026. Each district has a folder with `index.json` and category folders for schools, colleges and universities, MBBS medical colleges, hospitals, hotels, restaurants, and attractions. Each category file includes its source, reference year, definition, and coverage note.

## Coverage

- **Schools:** 119,349 named records in the ADS Initiative `schools-v10` extract, distributed across 55 districts. The official UDISE+ 2025–26 state total is 119,694; the 345-record difference means this extract is not a verified complete district census. The extract omits management, so ownership is marked “Not stated in source.”
- **MBBS medical colleges:** 34 records (20 government, 14 private) based on the NMC AY 2026–27 seat matrix dated 18 September 2026. Institutes of National Importance such as AIIMS Bhopal are outside this matrix.
- **Colleges, hospitals, hotels, restaurants, attractions:** existing curated site records only. These counts mean records indexed, not the total operating in the district. Where there are no indexed records, zero means “none in this directory,” not “none exist.”
- **Photos and ratings:** Google Maps content is requested live in the browser only after a user configures a Google Places API key. Photo URLs are not stored in this dataset; Google attribution and Maps links are shown. Static ratings are intentionally blank until verified from a named review platform.

## Rebuild

Run `npm run build:district-directories`. The script downloads the public school extract and writes the district JSON folders. It can also accept a local `.csv.gz` path as an argument.

## Sources

- [Madhya Pradesh district portal](https://mpdistricts.nic.in/)
- [UDISE+ 2025–26 official state total (PIB)](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2291272&lang=2&reg=48)
- [ADS Initiative schools-v10 extract](https://github.com/learnram/ads-schools-data/releases/tag/schools-v10)
- [National Medical Commission AY 2026–27 MBBS seat matrix](https://nmc.org.in/whats-new/download/1870)
- [Google Places policies](https://developers.google.com/maps/documentation/places/web-service/policies?hl=en)
