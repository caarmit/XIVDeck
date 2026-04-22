import {FFXIVPluginLink} from "./link/ffxivplugin/FFXIVPluginLink";
import {Streamdeck, Plugin as SDPlugin} from "@rweich/streamdeck-ts";
import {DidReceiveGlobalSettingsEvent, DidReceiveSettingsEvent} from "@rweich/streamdeck-events/dist/Events/Received";
import {
    ApplicationDidLaunchEvent,
    ApplicationDidTerminateEvent, KeyUpEvent, KeyDownEvent,
    DialPressEvent, DialRotateEvent, TouchTapEvent,
    WillAppearEvent, WillDisappearEvent, TitleParametersDidChangeEvent, DialDownEvent, DialUpEvent
} from "@rweich/streamdeck-events/dist/Events/Received/Plugin";
import {DefaultGlobalSettings, GlobalSettings} from "./util/GlobalSettings";
import {ButtonDispatcher} from "./button/ButtonDispatcher";
import {VersionUtils} from "./util/VersionUtils";
import {ObjectUtils} from "./util/ObjectUtils";

class XIVDeckPlugin {
    sdPluginLink: SDPlugin = new Streamdeck().plugin();
    xivPluginLink: FFXIVPluginLink = FFXIVPluginLink.createInstance(this.sdPluginLink);

    private dispatcher: ButtonDispatcher = new ButtonDispatcher();

    constructor() {            
        this.xivPluginLink.connect(true);
        this.sdPluginLink.on('didReceiveGlobalSettings', (ev: DidReceiveGlobalSettingsEvent) => this.handleDidReceiveGlobalSettings(ev));

        // button lifecycle
        this.sdPluginLink.on('willAppear', (ev: WillAppearEvent) => this.dispatcher.handleWillAppear(ev));
        this.sdPluginLink.on('willDisappear', (ev: WillDisappearEvent) => this.dispatcher.handleWillDisappear(ev));
        this.sdPluginLink.on('didReceiveSettings', (ev: DidReceiveSettingsEvent) => this.dispatcher.handleReceivedSettings(ev));

        // button interactivity events
        this.sdPluginLink.on('keyDown', (ev: KeyDownEvent) => this.dispatcher.dispatch(ev));
        this.sdPluginLink.on('keyUp', (ev: KeyUpEvent) => this.dispatcher.dispatch(ev));
        this.sdPluginLink.on('dialRotate', (ev: DialRotateEvent) => this.dispatcher.dispatch(ev));
        this.sdPluginLink.on('dialDown', (ev: DialDownEvent) => this.dispatcher.dispatch(ev));
        this.sdPluginLink.on('dialUp', (ev: DialUpEvent) => this.dispatcher.dispatch(ev));
        this.sdPluginLink.on('touchTap', (ev: TouchTapEvent) => this.dispatcher.dispatch(ev));
        this.sdPluginLink.on('titleParametersDidChange', (ev: TitleParametersDidChangeEvent) => this.dispatcher.dispatch(ev));

        // deprecated events
        this.sdPluginLink.on('dialPress', (ev: DialPressEvent) => {
            let appInfo = this.sdPluginLink.info.application as Record<string, string>;
            if (VersionUtils.semverCompare(appInfo['version'], '6.1') >= 0) {
                console.debug('Got deprecated event dialPress in a version that sends new events, ignoring.');
                return;
            }

            this.dispatcher.dispatch(ev);
        });

        this.sdPluginLink.getGlobalSettings(this.sdPluginLink.pluginUUID!);
    }

    handleDidReceiveGlobalSettings(event: DidReceiveGlobalSettingsEvent) {
        this.sdPluginLink.logMessage(`Received global settings: ${JSON.stringify(event.settings)}`);

        let globalSettings = ObjectUtils.deepMerge(DefaultGlobalSettings, (event.settings as GlobalSettings) || {});
        if (globalSettings.ws.hostname) this.xivPluginLink.hostname = globalSettings.ws.hostname;
        this.xivPluginLink.port = globalSettings.ws.port;

        this.sdPluginLink.logMessage(`FINAL PAYLOAD: ${JSON.stringify(globalSettings)}`);

        if (this.xivPluginLink.isReady()) {
            // will automatically reconnect, so long as the game is still alive.
            this.xivPluginLink.gracefulClose();
        } else {
            this.xivPluginLink.connect(true);
        }
    }
}

var SD_PLUGIN: XIVDeckPlugin | undefined = SD_PLUGIN ?? new XIVDeckPlugin();

export default SD_PLUGIN!;
