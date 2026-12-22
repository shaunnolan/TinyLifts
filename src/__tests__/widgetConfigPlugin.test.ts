import { XML } from '@expo/config-plugins';
import appConfig from '../../app.json';
import {
  DEFAULT_WIDGET_NEXT_LABEL,
  WIDGET_APP_LABEL,
  WIDGET_BRAND,
  WIDGET_DESCRIPTION,
  WIDGET_START_LABEL,
  WIDGET_START_URL,
} from '../copy/launchCopy';

declare const require: (moduleName: string) => any;
declare const process: { cwd: () => string };

const fs = require('fs');
const os = require('os');
const path = require('path');
const widgetPlugin = require('../../plugins/withTinyLiftsWidget');

function colorValue(xml: string, name: string): string | undefined {
  const match = xml.match(
    new RegExp(`<color\\s+name="${name}"[^>]*>([^<]+)</color>`)
  );
  return match?.[1];
}

describe('withTinyLiftsWidget config plugin', () => {
  let projectRoot: string;

  beforeEach(() => {
    projectRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), 'tinylifts-widget-plugin-')
    );
  });

  afterEach(() => {
    fs.rmSync(projectRoot, { recursive: true, force: true });
  });

  it('is registered in app.json alongside expo-notifications and the Android package', () => {
    expect(appConfig.expo.android.package).toBe(
      widgetPlugin.DEFAULT_PACKAGE_NAME
    );
    expect(appConfig.expo.plugins).toContain('expo-notifications');
    expect(appConfig.expo.plugins).toContain(
      './plugins/withTinyLiftsWidget'
    );
  });

  it('resolves the configured Android package with a safe fallback', () => {
    expect(
      widgetPlugin.resolvePackageName({
        android: { package: 'com.example.lifts' },
      })
    ).toBe('com.example.lifts');
    expect(widgetPlugin.resolvePackageName({ android: {} })).toBe(
      widgetPlugin.DEFAULT_PACKAGE_NAME
    );
    expect(widgetPlugin.resolvePackageName({})).toBe(
      widgetPlugin.DEFAULT_PACKAGE_NAME
    );
  });

  it('writes the Kotlin provider and resource files for light/dark styles', async () => {
    const packageName = 'com.example.tinylifts';
    const written: string[] = widgetPlugin.writeWidgetFiles(
      projectRoot,
      packageName
    );

    const expectedRelative = [
      'app/src/main/java/com/example/tinylifts/widget/TinyLiftsWidgetProvider.kt',
      'app/src/main/res/layout/tinylifts_widget.xml',
      'app/src/main/res/layout/tinylifts_widget_compact.xml',
      'app/src/main/res/drawable/tinylifts_widget_background.xml',
      'app/src/main/res/drawable/tinylifts_widget_button_background.xml',
      'app/src/main/res/values/tinylifts_widget_colors.xml',
      'app/src/main/res/values-night/tinylifts_widget_colors.xml',
      'app/src/main/res/values/tinylifts_widget_strings.xml',
      'app/src/main/res/xml/tinylifts_widget_info.xml',
    ];
    expect(written).toHaveLength(expectedRelative.length);
    for (const relative of expectedRelative) {
      expect(
        fs.existsSync(path.join(projectRoot, ...relative.split('/')))
      ).toBe(true);
    }

    const providerPath = path.join(
      projectRoot,
      'app',
      'src',
      'main',
      'java',
      'com',
      'example',
      'tinylifts',
      'widget',
      'TinyLiftsWidgetProvider.kt'
    );
    const provider = fs.readFileSync(providerPath, 'utf8');
    expect(provider).toContain('package com.example.tinylifts.widget');
    expect(provider).toContain('import com.example.tinylifts.R');
    expect(provider).not.toContain('__PACKAGE__');
    expect(provider).toContain('class TinyLiftsWidgetProvider : AppWidgetProvider()');
    expect(provider).toContain(`const val BRAND = "${WIDGET_BRAND}"`);
    expect(provider).toContain(
      `const val START_LABEL = "${WIDGET_START_LABEL}"`
    );
    expect(provider).toContain(
      `const val DEFAULT_NEXT_LABEL = "${DEFAULT_WIDGET_NEXT_LABEL}"`
    );
    expect(provider).toContain(
      `const val DEFAULT_DEEP_LINK = "${WIDGET_START_URL}"`
    );
    expect(provider).not.toContain('__WIDGET_');
    expect(provider).toContain('Intent.ACTION_VIEW');
    expect(provider).toContain('PendingIntent.FLAG_IMMUTABLE');
    expect(provider).toContain('R.layout.tinylifts_widget_compact');
    expect(provider).toContain('R.layout.tinylifts_widget');

    const squareLayout = fs.readFileSync(
      path.join(projectRoot, 'app/src/main/res/layout/tinylifts_widget.xml'),
      'utf8'
    );
    const compactLayout = fs.readFileSync(
      path.join(
        projectRoot,
        'app/src/main/res/layout/tinylifts_widget_compact.xml'
      ),
      'utf8'
    );
    for (const layout of [squareLayout, compactLayout]) {
      expect(layout).toContain('@+id/tinylifts_widget_brand');
      expect(layout).toContain('@+id/tinylifts_widget_next');
      expect(layout).toContain('@+id/tinylifts_widget_start');
      expect(layout).toContain('@drawable/tinylifts_widget_background');
      expect(layout).toContain('@drawable/tinylifts_widget_button_background');
      await expect(XML.parseXMLAsync(layout)).resolves.toBeTruthy();
    }

    const infoXml = fs.readFileSync(
      path.join(
        projectRoot,
        'app/src/main/res/xml/tinylifts_widget_info.xml'
      ),
      'utf8'
    );
    await expect(XML.parseXMLAsync(infoXml)).resolves.toBeTruthy();
    expect(infoXml).toContain('android:minWidth="110dp"');
    expect(infoXml).toContain('android:minResizeHeight="40dp"');
    expect(infoXml).toContain('android:resizeMode="horizontal|vertical"');
    expect(infoXml).toContain('android:updatePeriodMillis="0"');
    expect(infoXml).toContain('android:widgetCategory="home_screen"');

    const lightColors = fs.readFileSync(
      path.join(
        projectRoot,
        'app/src/main/res/values/tinylifts_widget_colors.xml'
      ),
      'utf8'
    );
    const darkColors = fs.readFileSync(
      path.join(
        projectRoot,
        'app/src/main/res/values-night/tinylifts_widget_colors.xml'
      ),
      'utf8'
    );
    await expect(XML.parseXMLAsync(lightColors)).resolves.toBeTruthy();
    await expect(XML.parseXMLAsync(darkColors)).resolves.toBeTruthy();

    // Light: Chalk & Steel; Dark: Iron & Graphite (src/theme/tokens.ts).
    expect(colorValue(lightColors, 'tinylifts_widget_card')).toBe('#FFFFFF');
    expect(colorValue(lightColors, 'tinylifts_widget_canvas')).toBe('#EEF1F3');
    expect(colorValue(lightColors, 'tinylifts_widget_border')).toBe('#DDE3E8');
    expect(colorValue(lightColors, 'tinylifts_widget_ink_primary')).toBe(
      '#12161A'
    );
    expect(colorValue(lightColors, 'tinylifts_widget_ink_secondary')).toBe(
      '#56606B'
    );
    expect(colorValue(lightColors, 'tinylifts_widget_accent')).toBe('#10B981');
    expect(colorValue(lightColors, 'tinylifts_widget_on_accent')).toBe(
      '#FFFFFF'
    );

    expect(colorValue(darkColors, 'tinylifts_widget_card')).toBe('#171D24');
    expect(colorValue(darkColors, 'tinylifts_widget_canvas')).toBe('#0D1115');
    expect(colorValue(darkColors, 'tinylifts_widget_border')).toBe('#26303B');
    expect(colorValue(darkColors, 'tinylifts_widget_ink_primary')).toBe(
      '#F8FAFC'
    );
    expect(colorValue(darkColors, 'tinylifts_widget_ink_secondary')).toBe(
      '#94A3B8'
    );
    expect(colorValue(darkColors, 'tinylifts_widget_accent')).toBe('#10B981');
    expect(colorValue(darkColors, 'tinylifts_widget_on_accent')).toBe(
      '#042F21'
    );

    const stringsXml = fs.readFileSync(
      path.join(
        projectRoot,
        'app/src/main/res/values/tinylifts_widget_strings.xml'
      ),
      'utf8'
    );
    await expect(XML.parseXMLAsync(stringsXml)).resolves.toBeTruthy();
    expect(stringsXml).toContain(`>${WIDGET_APP_LABEL}<`);
    expect(stringsXml).toContain(`>${WIDGET_DESCRIPTION}<`);
    expect(stringsXml).toContain(`>${WIDGET_BRAND}<`);
    expect(stringsXml).toContain(`>${DEFAULT_WIDGET_NEXT_LABEL}<`);
    expect(stringsXml).toContain(`>${WIDGET_START_LABEL}<`);
    expect(stringsXml).not.toContain('__WIDGET_');

    for (const drawable of [
      'app/src/main/res/drawable/tinylifts_widget_background.xml',
      'app/src/main/res/drawable/tinylifts_widget_button_background.xml',
    ]) {
      const contents = fs.readFileSync(
        path.join(projectRoot, ...drawable.split('/')),
        'utf8'
      );
      await expect(XML.parseXMLAsync(contents)).resolves.toBeTruthy();
    }
  });

  it('injects the AppWidgetProvider receiver into the Android manifest idempotently', () => {
    const manifest: any = {
      manifest: {
        application: [
          {
            $: {
              'android:name': '.MainApplication',
            },
          },
        ],
      },
    };

    const result = widgetPlugin.injectWidgetReceiver(
      manifest,
      'com.example.tinylifts'
    );
    const application = result.manifest.application[0];
    expect(application.receiver).toHaveLength(1);
    const receiver = application.receiver[0];
    expect(receiver.$['android:name']).toBe(
      'com.example.tinylifts.widget.TinyLiftsWidgetProvider'
    );
    expect(receiver.$['android:exported']).toBe('true');
    expect(receiver.$['android:label']).toBe(
      '@string/tinylifts_widget_label'
    );
    expect(receiver['intent-filter'][0].action[0].$['android:name']).toBe(
      'android.appwidget.action.APPWIDGET_UPDATE'
    );
    expect(receiver['meta-data'][0].$).toEqual({
      'android:name': 'android.appwidget.provider',
      'android:resource': '@xml/tinylifts_widget_info',
    });

    widgetPlugin.injectWidgetReceiver(result, 'com.example.tinylifts');
    expect(result.manifest.application[0].receiver).toHaveLength(1);
  });

  it('attaches manifest and dangerous mods when applied to a config', () => {
    const config = {
      android: { package: 'com.example.tinylifts' },
    };
    const result = widgetPlugin.withTinyLiftsWidget(config, {});
    expect(result.mods.android.manifest).toBeDefined();
    expect(result.mods.android.dangerous).toBeDefined();
  });
});

describe('Local TinyLiftsWidget native module wiring', () => {
  it('declares the Android Expo module and shared preference contract', () => {
    const moduleRoot = path.join(process.cwd(), 'modules', 'tiny-lifts-widget');
    const moduleConfig = JSON.parse(
      fs.readFileSync(path.join(moduleRoot, 'expo-module.config.json'), 'utf8')
    );
    expect(moduleConfig.platforms).toEqual(['android']);
    expect(moduleConfig.android.modules).toEqual([
      'expo.modules.tinyliftswidget.TinyLiftsWidgetModule',
    ]);

    const buildGradle = fs.readFileSync(
      path.join(moduleRoot, 'android', 'build.gradle'),
      'utf8'
    );
    expect(buildGradle).toContain("id 'expo-module-gradle-plugin'");
    expect(buildGradle).toContain('namespace "expo.modules.tinyliftswidget"');

    const kotlin = fs.readFileSync(
      path.join(
        moduleRoot,
        'android',
        'src',
        'main',
        'java',
        'expo',
        'modules',
        'tinyliftswidget',
        'TinyLiftsWidgetModule.kt'
      ),
      'utf8'
    );
    expect(kotlin).toContain('class TinyLiftsWidgetModule : Module()');
    expect(kotlin).toContain('Name("TinyLiftsWidget")');
    expect(kotlin).toContain('AsyncFunction("setNextActionAsync")');
    expect(kotlin).toContain('AsyncFunction("refreshAsync")');
    expect(kotlin).toContain('const val PREFS_NAME = "tinylifts_widget"');
    expect(kotlin).toContain('const val KEY_NEXT_LABEL = "next_label"');
    expect(kotlin).toContain('const val KEY_DEEP_LINK = "deep_link"');
    expect(kotlin).toContain('.widget.TinyLiftsWidgetProvider');

    const provider = fs.readFileSync(
      path.join(
        process.cwd(),
        'plugins',
        'tiny-lifts-widget',
        'TinyLiftsWidgetProvider.kt'
      ),
      'utf8'
    );
    expect(provider).toContain('const val PREFS_NAME = "tinylifts_widget"');
    expect(provider).toContain('const val KEY_NEXT_LABEL = "next_label"');
    expect(provider).toContain('const val KEY_DEEP_LINK = "deep_link"');
  });
});
