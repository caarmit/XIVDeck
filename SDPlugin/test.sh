yarn build
cp -r dist/* /var/home/terry/.var/app/me.amankhanna.opendeck/config/opendeck/plugins
/usr/bin/flatpak run --branch=stable --arch=x86_64 --command=opendeck me.amankhanna.opendeck