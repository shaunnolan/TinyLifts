const fs = require('fs');
const path = require('path');
const widgetCopy = require(path.join(
  __dirname,
  '..',
  'src',
  'copy',
  'widgetCopy.json'
));
const {
  AndroidConfig,
  createRunOncePlugin,
  withAndroidManifest,
  withDangerousMod,
} = require('@expo/config-plugins');

const DEFAULT_PACKAGE_NAME = 'com.anonymous.tinylifts';
const TEMPLATE_ROOT = path.join(__dirname, 'tiny-lifts-widget');
const PACKAGE_TOKEN = '__PACKAGE__';
const RECEIVER_NAME_SUFFIX = '.widget.TinyLiftsWidgetProvider';
const PROVIDER_TEMPLATE = 'TinyLiftsWidgetProvider.kt';

const WIDGET_COPY_TOKENS = {
  __WIDGET_APP_LABEL__: widgetCopy.appLabel,
  __WIDGET_DESCRIPTION__: widgetCopy.description,
  __WIDGET_BRAND__: widgetCopy.brand,
  __WIDGET_DEFAULT_NEXT_LABEL__: widgetCopy.defaultNextLabel,
  __WIDGET_START_LABEL__: widgetCopy.startLabel,
  __WIDGET_START_URL__: widgetCopy.startUrl,
};

function escapeKotlinString(value) {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function escapeXmlText(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function replaceWidgetCopyTokens(contents, escape) {
  return Object.entries(WIDGET_COPY_TOKENS).reduce(
    (result, [token, value]) => result.split(token).join(escape(value)),
    contents
  );
}

function resolvePackageName(config) {
  const configuredPackage =
    config && config.android && typeof config.android.package === 'string'
      ? config.android.package.trim()
      : '';
  return configuredPackage || DEFAULT_PACKAGE_NAME;
}

function widgetTemplateEntries(packageName) {
  const javaPackagePath = packageName.split('.').join(path.sep);
  return [
    {
      template: PROVIDER_TEMPLATE,
      destination: path.join(
        'app',
        'src',
        'main',
        'java',
        javaPackagePath,
        'widget',
        'TinyLiftsWidgetProvider.kt'
      ),
      transform: (contents) =>
        replaceWidgetCopyTokens(
          contents.split(PACKAGE_TOKEN).join(packageName),
          escapeKotlinString
        ),
    },
    {
      template: path.join('res', 'layout', 'tinylifts_widget.xml'),
      destination: path.join(
        'app',
        'src',
        'main',
        'res',
        'layout',
        'tinylifts_widget.xml'
      ),
    },
    {
      template: path.join('res', 'layout', 'tinylifts_widget_compact.xml'),
      destination: path.join(
        'app',
        'src',
        'main',
        'res',
        'layout',
        'tinylifts_widget_compact.xml'
      ),
    },
    {
      template: path.join('res', 'drawable', 'tinylifts_widget_background.xml'),
      destination: path.join(
        'app',
        'src',
        'main',
        'res',
        'drawable',
        'tinylifts_widget_background.xml'
      ),
    },
    {
      template: path.join(
        'res',
        'drawable',
        'tinylifts_widget_button_background.xml'
      ),
      destination: path.join(
        'app',
        'src',
        'main',
        'res',
        'drawable',
        'tinylifts_widget_button_background.xml'
      ),
    },
    {
      template: path.join('res', 'values', 'tinylifts_widget_colors.xml'),
      destination: path.join(
        'app',
        'src',
        'main',
        'res',
        'values',
        'tinylifts_widget_colors.xml'
      ),
    },
    {
      template: path.join(
        'res',
        'values-night',
        'tinylifts_widget_colors.xml'
      ),
      destination: path.join(
        'app',
        'src',
        'main',
        'res',
        'values-night',
        'tinylifts_widget_colors.xml'
      ),
    },
    {
      template: path.join('res', 'values', 'tinylifts_widget_strings.xml'),
      destination: path.join(
        'app',
        'src',
        'main',
        'res',
        'values',
        'tinylifts_widget_strings.xml'
      ),
      transform: (contents) => replaceWidgetCopyTokens(contents, escapeXmlText),
    },
    {
      template: path.join('res', 'xml', 'tinylifts_widget_info.xml'),
      destination: path.join(
        'app',
        'src',
        'main',
        'res',
        'xml',
        'tinylifts_widget_info.xml'
      ),
    },
  ];
}

/**
 * Copies the widget Kotlin provider and res/ resources into the generated
 * Android project. Returns the written absolute paths for diagnostics/tests.
 */
function writeWidgetFiles(platformProjectRoot, packageName) {
  const written = [];
  for (const entry of widgetTemplateEntries(packageName)) {
    const sourcePath = path.join(TEMPLATE_ROOT, entry.template);
    const destinationPath = path.join(platformProjectRoot, entry.destination);
    let contents = fs.readFileSync(sourcePath, 'utf8');
    if (entry.transform) {
      contents = entry.transform(contents);
    }
    fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
    fs.writeFileSync(destinationPath, contents);
    written.push(destinationPath);
  }
  return written;
}

function injectWidgetReceiver(androidManifest, packageName = DEFAULT_PACKAGE_NAME) {
  const mainApplication =
    AndroidConfig.Manifest.getMainApplicationOrThrow(androidManifest);
  const receiverName = `${packageName}${RECEIVER_NAME_SUFFIX}`;
  const existingReceivers = Array.isArray(mainApplication.receiver)
    ? mainApplication.receiver
    : [];
  const alreadyPresent = existingReceivers.some(
    (receiver) => receiver && receiver.$ && receiver.$['android:name'] === receiverName
  );
  if (alreadyPresent) {
    mainApplication.receiver = existingReceivers;
    return androidManifest;
  }

  mainApplication.receiver = [
    ...existingReceivers,
    {
      $: {
        'android:name': receiverName,
        'android:exported': 'true',
        'android:label': '@string/tinylifts_widget_label',
      },
      'intent-filter': [
        {
          action: [
            {
              $: {
                'android:name': 'android.appwidget.action.APPWIDGET_UPDATE',
              },
            },
          ],
        },
      ],
      'meta-data': [
        {
          $: {
            'android:name': 'android.appwidget.provider',
            'android:resource': '@xml/tinylifts_widget_info',
          },
        },
      ],
    },
  ];
  return androidManifest;
}

function withTinyLiftsWidget(config, props = {}) {
  const packageName =
    (props && typeof props.packageName === 'string' && props.packageName.trim()) ||
    resolvePackageName(config);

  config = withAndroidManifest(config, (modConfig) => {
    modConfig.modResults = injectWidgetReceiver(
      modConfig.modResults,
      packageName
    );
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      writeWidgetFiles(
        modConfig.modRequest.platformProjectRoot,
        packageName
      );
      return modConfig;
    },
  ]);

  return config;
}

const plugin = createRunOncePlugin(
  withTinyLiftsWidget,
  'with-tinylifts-widget',
  '1.0.0'
);

module.exports = plugin;
module.exports.withTinyLiftsWidget = withTinyLiftsWidget;
module.exports.writeWidgetFiles = writeWidgetFiles;
module.exports.injectWidgetReceiver = injectWidgetReceiver;
module.exports.resolvePackageName = resolvePackageName;
module.exports.widgetTemplateEntries = widgetTemplateEntries;
module.exports.DEFAULT_PACKAGE_NAME = DEFAULT_PACKAGE_NAME;
module.exports.TEMPLATE_ROOT = TEMPLATE_ROOT;
module.exports.RECEIVER_NAME_SUFFIX = RECEIVER_NAME_SUFFIX;
