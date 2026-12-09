set -e
R=/home/user/gevelzorg; V=/home/user/v3; S=/home/user/site3
cat $V/design-orig.css $V/v3.css $V/scenes.css > $R/src/app/design.css
cat $V/site-orig.js $V/v3.js > $R/public/site.js
python3 $V/build.py
sed 's#url(/fonts/#url(fonts/#g' $R/src/app/design.css > $S/style.css
cat /home/user/art2/site.js $V/v3.js > $S/site.js
mkdir -p $S/img $S/fonts
cp $R/public/fonts/*.woff2 $S/fonts/
# alleen gebruikte beelden kopiëren
grep -rhoE 'img/[a-z0-9-]+\.webp' $S --include=*.html | sort -u | while read f; do cp $R/public/$f $S/$f; done
echo "beelden: $(ls $S/img | wc -l)"
