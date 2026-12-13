import React, { useEffect, useState } from 'react';
import {
  SafeAreaView, View, Text, TextInput, Pressable, ScrollView,
  Switch, StyleSheet, Image, Alert, ActivityIndicator
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';

const PURPLE = '#9b5cff';
const STORE_KEY = 'ali-studio-v2';
const defaults = {
  personal: { enabled: true, kind: 'Playing', activity: 'Ali Studio', details: 'Building something great', image: '' },
  astro: { enabled: true, kind: 'Playing', activity: 'ASTRO AI', details: 'Always here to help', image: '' }
};

const translations = {
  ar: {
    tagline: 'مركز التحكم بالنشاط',
    appIconTitle: 'أيقونة التطبيق', appIconChoose: '＋ اختر أيقونة من الاستديو',
    appIconHint: 'احفظ اختيارك ومعاينته هنا. تغيير أيقونة التطبيق المثبتة يحتاج إصدار APK جديد بهذه الصورة.', appIconRemove: 'إزالة الاختيار',
    personal: 'حسابي الشخصي', astro: 'ASTRO',
    personalTitle: 'تخصيص حسابك', astroTitle: 'تخصيص ASTRO',
    separate: 'كل حساب له إعداداته المستقلة.',
    enabled: 'تفعيل النشاط', kind: 'نوع النشاط', activity: 'اسم النشاط',
    activityPlaceholder: 'اكتب اسم النشاط', details: 'التفاصيل',
    detailsPlaceholder: 'وش ودك يظهر تحت النشاط؟', image: 'صورة المعاينة',
    chooseImage: '＋ اختر صورة من الاستديو', removeImage: 'إزالة الصورة',
    imageHint: 'الصورة للمعاينة داخل التطبيق.',
    linkBot: 'ربط البوت', apiDesc: 'اربط التطبيق بواجهة API الخاصة ببوت ASTRO.',
    apiBase: 'رابط API الأساسي', token: 'مفتاح الاتصال',
    apiPlaceholder: '192.168.1.10:3001 أو http://IP:3001', tokenPlaceholder: 'API Token',
    tokenHint: 'المفتاح يُحفظ في التخزين الآمن على جهازك. لا تشاركه مع أحد.',
    preview: 'معاينة النشاط', on: 'النشاط مفعّل', off: 'النشاط متوقف',
    save: 'حفظ الإعدادات', send: 'إرسال الإعدادات إلى ASTRO',
    note: 'تنبيه: إعدادات الحساب الشخصي تُحفظ وتُعرض للمعاينة فقط؛ Discord لا يتيح تغيير Rich Presence للحساب الشخصي رسميًا من أندرويد. إعدادات ASTRO تحتاج تشغيل API في البوت.',
    loading: 'جاري تجهيز Ali Studio...',
    savedTitle: 'تم الحفظ', saved: 'حفظنا إعداداتك على الجهاز.',
    saveErrorTitle: 'تعذر الحفظ', saveError: 'تأكد من مساحة الجهاز وحاول مرة ثانية.',
    permissionTitle: 'نحتاج إذن الصور', permission: 'اسمح للتطبيق بالوصول للصور عشان تختار صورة النشاط.',
    missingTitle: 'بيانات ناقصة', missing: 'أدخل رابط API ومفتاح الاتصال الخاصين ببوت ASTRO.',
    secureUrlTitle: 'عنوان IP غير صالح', secureUrl: 'اكتب IP مع المنفذ مثل 123.123.123.123:3001، أو أضف http:// قبله.',
    tokenShortTitle: 'مفتاح الاتصال قصير', tokenShort: 'مفتاح الاتصال لازم يكون 16 حرفًا على الأقل.',
    sentTitle: 'تم الإرسال', sent: 'وصلت إعدادات النشاط إلى ASTRO.',
    connectionTitle: 'تعذر الاتصال', connection: 'تأكد من الرابط ومن تشغيل API في البوت.',
    playing: 'يلعب', watching: 'يشاهد', listening: 'يستمع', competing: 'يتنافس'
  },
  en: {
    tagline: 'Activity Control Center',
    appIconTitle: 'App icon', appIconChoose: '＋ Choose icon from gallery',
    appIconHint: 'Save and preview your choice here. Changing the installed launcher icon requires a new APK built with this image.', appIconRemove: 'Remove selection',
    personal: 'My Account', astro: 'ASTRO',
    personalTitle: 'Personal Profile', astroTitle: 'ASTRO Profile',
    separate: 'Each profile has its own independent settings.',
    enabled: 'Enable activity', kind: 'Activity type', activity: 'Activity name',
    activityPlaceholder: 'Enter an activity name', details: 'Details',
    detailsPlaceholder: 'What should appear under the activity?', image: 'Preview image',
    chooseImage: '＋ Choose an image', removeImage: 'Remove image',
    imageHint: 'This image is shown in the in-app preview.',
    linkBot: 'Connect bot', apiDesc: 'Connect the app to your ASTRO bot API.',
    apiBase: 'API base URL', token: 'API token',
    apiPlaceholder: '192.168.1.10:3001 or http://IP:3001', tokenPlaceholder: 'API token',
    tokenHint: 'Your token is stored securely on this device. Never share it.',
    preview: 'Activity preview', on: 'Activity enabled', off: 'Activity disabled',
    save: 'Save settings', send: 'Send settings to ASTRO',
    note: 'Note: Personal account settings are saved and previewed only. Discord does not officially allow changing personal Rich Presence directly from Android. ASTRO updates require the bot API to be enabled.',
    loading: 'Loading Ali Studio...',
    savedTitle: 'Saved', saved: 'Your settings have been saved on this device.',
    saveErrorTitle: 'Could not save', saveError: 'Check your device storage and try again.',
    permissionTitle: 'Photo permission required', permission: 'Allow photo access so you can choose an activity image.',
    missingTitle: 'Missing details', missing: 'Enter the ASTRO API URL and access token.',
    secureUrlTitle: 'Invalid IP or URL', secureUrl: 'Enter an IP with port, such as 123.123.123.123:3001, or prefix it with http://.',
    tokenShortTitle: 'Token is too short', tokenShort: 'The API token must be at least 16 characters long.',
    sentTitle: 'Sent', sent: 'Activity settings were sent to ASTRO.',
    connectionTitle: 'Connection failed', connection: 'Check the API URL and make sure the bot API is running.',
    playing: 'Playing', watching: 'Watching', listening: 'Listening', competing: 'Competing'
  }
};
const activityTypes = ['Playing', 'Watching', 'Listening', 'Competing'];

export default function App() {
  const [tab, setTab] = useState('personal');
  const [language, setLanguage] = useState('ar');
  const [profiles, setProfiles] = useState(defaults);
  const [appIcon, setAppIcon] = useState('');
  const [apiUrl, setApiUrl] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const isAr = language === 'ar';
  const t = translations[language];
  const textAlign = isAr ? 'right' : 'left';
  const rowDirection = isAr ? 'row-reverse' : 'row';

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          setProfiles({
            personal: { ...defaults.personal, ...(saved.personal || {}) },
            astro: { ...defaults.astro, ...(saved.astro || {}) }
          });
          setApiUrl(saved.apiUrl || '');
          setAppIcon(saved.appIcon || '');
          if (saved.language === 'ar' || saved.language === 'en') setLanguage(saved.language);
        }
        const token = await SecureStore.getItemAsync('ali-studio-astro-token');
        if (token) setApiToken(token);
      } catch {
        Alert.alert('Ali Studio', translations.ar.saveError);
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const current = profiles[tab];
  const update = (key, value) => setProfiles(old => ({
    ...old, [tab]: { ...old[tab], [key]: value }
  }));

  const save = async () => {
    try {
      await AsyncStorage.setItem(STORE_KEY, JSON.stringify({ ...profiles, apiUrl, appIcon, language }));
      if (apiToken) await SecureStore.setItemAsync('ali-studio-astro-token', apiToken);
      else await SecureStore.deleteItemAsync('ali-studio-astro-token');
      Alert.alert(t.savedTitle, t.saved);
    } catch {
      Alert.alert(t.saveErrorTitle, t.saveError);
    }
  };

  const changeLanguage = async () => {
    const nextLanguage = language === 'ar' ? 'en' : 'ar';
    setLanguage(nextLanguage);
    try {
      await AsyncStorage.setItem(STORE_KEY, JSON.stringify({ ...profiles, apiUrl, appIcon, language: nextLanguage }));
    } catch {
      Alert.alert(translations[nextLanguage].saveErrorTitle, translations[nextLanguage].saveError);
    }
  };

  const chooseImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(t.permissionTitle, t.permission);
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85
      });
      if (!result.canceled && result.assets?.[0]?.uri) update('image', result.assets[0].uri);
    } catch {
      Alert.alert(t.permissionTitle, t.permission);
    }
  };

  const chooseAppIcon = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(t.permissionTitle, t.permission);
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1
      });
      if (!result.canceled && result.assets?.[0]?.uri) setAppIcon(result.assets[0].uri);
    } catch {
      Alert.alert(t.permissionTitle, t.permission);
    }
  };

  const sendAstro = async () => {
    if (!apiUrl.trim() || !apiToken.trim()) {
      Alert.alert(t.missingTitle, t.missing);
      return;
    }
    const enteredAddress = apiUrl.trim();
    const normalizedApiUrl = /^https?:\/\//i.test(enteredAddress)
      ? enteredAddress
      : 'http://' + enteredAddress;
    if (!/^https?:\/\/[^\s/]+(?::\d+)?(?:\/.*)?$/i.test(normalizedApiUrl)) {
      Alert.alert(t.secureUrlTitle, t.secureUrl);
      return;
    }
    if (apiToken.trim().length < 16) {
      Alert.alert(t.tokenShortTitle, t.tokenShort);
      return;
    }
    setBusy(true);
    try {
      await AsyncStorage.setItem(STORE_KEY, JSON.stringify({ ...profiles, apiUrl: normalizedApiUrl, appIcon, language }));
      setApiUrl(normalizedApiUrl);
      await SecureStore.setItemAsync('ali-studio-astro-token', apiToken);
      const base = apiUrl.trim().replace(/\/$/, '');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      let response;
      try {
        response = await fetch(base + '/api/astro/presence', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + apiToken.trim()
        },
          body: JSON.stringify({
            enabled: profiles.astro.enabled,
            type: profiles.astro.kind,
            name: profiles.astro.activity,
            details: profiles.astro.details
          }),
          signal: controller.signal
        });
      } finally {
        clearTimeout(timeout);
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'HTTP ' + response.status);
      Alert.alert(t.sentTitle, t.sent);
    } catch (error) {
      Alert.alert(t.connectionTitle, error.message || t.connection);
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) {
    return (
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        <View style={s.loading}>
          <ActivityIndicator color={PURPLE} size="large" />
          <Text style={s.muted}>{t.loading}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const activityLabel = value => ({
    Playing: t.playing, Watching: t.watching,
    Listening: t.listening, Competing: t.competing
  }[value] || value);

  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <View style={[s.header, { flexDirection: rowDirection }]}>
          <View>
            <Text style={s.brand}>ALI STUDIO</Text>
            <Text style={[s.sub, { textAlign }]}>{t.tagline}</Text>
          </View>
          <Pressable onPress={changeLanguage} style={s.languageButton}>
            <Text style={s.languageText}>{isAr ? 'EN' : 'عربي'}</Text>
          </Pressable>
        </View>

        <View style={s.card}>
          <Text style={[s.heading, { textAlign }]}>{t.appIconTitle}</Text>
          <Text style={[s.hint, { textAlign }]}>{t.appIconHint}</Text>
          <View style={[s.appIconRow, { flexDirection: rowDirection }]}>
            {appIcon ? <Image source={{ uri: appIcon }} style={s.appIconPreview} /> : <View style={s.appIconEmpty}><Text style={s.avatarText}>A</Text></View>}
            <View style={s.appIconActions}>
              <Pressable style={s.upload} onPress={chooseAppIcon}><Text style={s.uploadText}>{t.appIconChoose}</Text></Pressable>
              {appIcon ? <Pressable onPress={() => setAppIcon('')}><Text style={s.remove}>{t.appIconRemove}</Text></Pressable> : null}
            </View>
          </View>
        </View>

        <View style={[s.tabs, { flexDirection: rowDirection }]}>
          <Pressable onPress={() => setTab('personal')} style={[s.tab, tab === 'personal' && s.active]}>
            <Text style={s.tabText}>{t.personal}</Text>
          </Pressable>
          <Pressable onPress={() => setTab('astro')} style={[s.tab, tab === 'astro' && s.active]}>
            <Text style={s.tabText}>{t.astro}</Text>
          </Pressable>
        </View>

        <View style={s.card}>
          <Text style={[s.heading, { textAlign }]}>{tab === 'personal' ? t.personalTitle : t.astroTitle}</Text>
          <Text style={[s.muted, { textAlign }]}>{t.separate}</Text>

          <View style={[s.line, { flexDirection: rowDirection }]}>
            <Text style={s.label}>{t.enabled}</Text>
            <Switch value={current.enabled} onValueChange={v => update('enabled', v)} trackColor={{ true: PURPLE }} />
          </View>

          <Text style={[s.label, { textAlign }]}>{t.kind}</Text>
          <View style={[s.types, { flexDirection: rowDirection }]}>
            {activityTypes.map(value => (
              <Pressable key={value} onPress={() => update('kind', value)}
                style={[s.type, current.kind === value && s.typeOn]}>
                <Text style={s.typeText}>{activityLabel(value)}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={[s.label, { textAlign }]}>{t.activity}</Text>
          <TextInput style={[s.input, { textAlign }]} value={current.activity}
            onChangeText={v => update('activity', v)} placeholder={t.activityPlaceholder}
            placeholderTextColor="#81788e" />

          <Text style={[s.label, { textAlign }]}>{t.details}</Text>
          <TextInput style={[s.input, s.multiline, { textAlign }]} value={current.details}
            onChangeText={v => update('details', v)} placeholder={t.detailsPlaceholder}
            placeholderTextColor="#81788e" multiline />

          <Text style={[s.label, { textAlign }]}>{t.image}</Text>
          <Pressable style={s.upload} onPress={chooseImage}>
            <Text style={s.uploadText}>{t.chooseImage}</Text>
          </Pressable>
          {current.image ? (
            <View style={[s.imageRow, { flexDirection: rowDirection }]}>
              <Image source={{ uri: current.image }} style={s.chosenImage} />
              <Pressable onPress={() => update('image', '')}><Text style={s.remove}>{t.removeImage}</Text></Pressable>
            </View>
          ) : <Text style={[s.hint, { textAlign }]}>{t.imageHint}</Text>}
        </View>

        {tab === 'astro' && (
          <View style={s.card}>
            <Text style={[s.heading, { textAlign }]}>{t.linkBot}</Text>
            <Text style={[s.muted, { textAlign }]}>{t.apiDesc}</Text>
            <Text style={[s.label, { textAlign }]}>{t.apiBase}</Text>
            <TextInput style={[s.input, { textAlign: 'left' }]} value={apiUrl} onChangeText={setApiUrl}
              placeholder={t.apiPlaceholder} placeholderTextColor="#81788e"
              autoCapitalize="none" keyboardType="url" />
            <Text style={[s.label, { textAlign }]}>{t.token}</Text>
            <TextInput style={[s.input, { textAlign: 'left' }]} value={apiToken} onChangeText={setApiToken}
              placeholder={t.tokenPlaceholder} placeholderTextColor="#81788e"
              autoCapitalize="none" secureTextEntry />
            <Text style={[s.hint, { textAlign }]}>{t.tokenHint}</Text>
          </View>
        )}

        <View style={s.card}>
          <Text style={[s.heading, { textAlign }]}>{t.preview}</Text>
          <View style={[s.preview, { flexDirection: rowDirection }]}>
            {current.image ? <Image source={{ uri: current.image }} style={s.previewImage} /> :
              <View style={s.avatar}><Text style={s.avatarText}>{tab === 'astro' ? 'A' : 'A'}</Text></View>}
            <View style={s.previewBody}>
              <Text style={[s.previewTitle, { textAlign }]}>{activityLabel(current.kind)} {current.activity || '—'}</Text>
              <Text style={[s.previewDetails, { textAlign }]}>{current.details || ' '}</Text>
              <Text style={[s.small, { textAlign }]}>{current.enabled ? t.on : t.off} · {tab === 'astro' ? 'ASTRO' : t.personal}</Text>
            </View>
          </View>
        </View>

        <Pressable style={s.save} onPress={save}>
          <Text style={s.saveText}>{t.save}</Text>
        </Pressable>
        {tab === 'astro' && (
          <Pressable style={[s.send, busy && s.disabled]} onPress={sendAstro} disabled={busy}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.sendText}>{t.send}</Text>}
          </Pressable>
        )}

        <Text style={[s.note, { textAlign }]}>{t.note}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#090711' },
  page: { padding: 20, paddingBottom: 42 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  header: { justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  brand: { color: '#fff', fontSize: 27, fontWeight: '900', letterSpacing: 3, textAlign: 'left' },
  sub: { color: PURPLE, fontSize: 13, marginTop: 5 },
  languageButton: { backgroundColor: '#211630', borderWidth: 1, borderColor: PURPLE, borderRadius: 10, minWidth: 54, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  languageText: { color: '#fff', fontWeight: '900' },
  tabs: { backgroundColor: '#171321', padding: 5, borderRadius: 14, marginBottom: 16 },
  tab: { flex: 1, padding: 13, alignItems: 'center', borderRadius: 10, minHeight: 46, justifyContent: 'center' },
  active: { backgroundColor: '#6d3bc1' },
  tabText: { color: '#fff', fontWeight: '800' },
  card: { backgroundColor: '#15111f', borderColor: '#30243f', borderWidth: 1, borderRadius: 18, padding: 17, marginBottom: 15 },
  heading: { color: '#fff', fontSize: 19, fontWeight: '800' },
  muted: { color: '#9b93a8', fontSize: 12, marginTop: 6 },
  line: { justifyContent: 'space-between', alignItems: 'center', marginVertical: 13 },
  label: { color: '#e0d8eb', fontSize: 13, fontWeight: '700', marginTop: 14, marginBottom: 8 },
  types: { flexWrap: 'wrap', gap: 7 },
  type: { borderWidth: 1, borderColor: '#453653', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, minHeight: 42, justifyContent: 'center' },
  typeOn: { backgroundColor: '#6d3bc1', borderColor: PURPLE },
  typeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  input: { backgroundColor: '#0d0a14', borderWidth: 1, borderColor: '#392d48', borderRadius: 10, padding: 13, color: '#fff', minHeight: 48 },
  multiline: { minHeight: 82, textAlignVertical: 'top' },
  upload: { borderWidth: 1, borderColor: PURPLE, borderStyle: 'dashed', borderRadius: 12, padding: 15, alignItems: 'center', backgroundColor: '#211630', minHeight: 48, justifyContent: 'center' },
  uploadText: { color: '#d9c3ff', fontWeight: '700' },
  appIconRow: { alignItems: 'center', gap: 14, marginTop: 12 },
  appIconPreview: { width: 88, height: 88, borderRadius: 20, backgroundColor: '#0d0a14' },
  appIconEmpty: { width: 88, height: 88, borderRadius: 20, backgroundColor: PURPLE, alignItems: 'center', justifyContent: 'center' },
  appIconActions: { flex: 1, gap: 10 },
  imageRow: { alignItems: 'center', gap: 14, marginTop: 12 },
  chosenImage: { width: 64, height: 64, borderRadius: 12 },
  remove: { color: '#ff7777', fontSize: 12, fontWeight: '700' },
  hint: { color: '#93899f', fontSize: 11, marginTop: 8, lineHeight: 17 },
  preview: { alignItems: 'center', gap: 12, backgroundColor: '#0d0a14', padding: 14, borderRadius: 12, marginTop: 12 },
  avatar: { width: 54, height: 54, borderRadius: 14, backgroundColor: PURPLE, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 24, fontWeight: '900' },
  previewImage: { width: 54, height: 54, borderRadius: 12 },
  previewBody: { flex: 1 },
  previewTitle: { color: '#fff', fontWeight: '800' },
  previewDetails: { color: '#bdb4ca', fontSize: 12, marginTop: 4 },
  small: { color: '#777', fontSize: 10, marginTop: 6 },
  save: { backgroundColor: PURPLE, padding: 16, borderRadius: 13, alignItems: 'center', minHeight: 50, justifyContent: 'center' },
  saveText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  send: { backgroundColor: '#37234e', borderWidth: 1, borderColor: PURPLE, padding: 15, borderRadius: 13, alignItems: 'center', minHeight: 50, justifyContent: 'center', marginTop: 10 },
  sendText: { color: '#fff', fontWeight: '800' },
  disabled: { opacity: 0.6 },
  note: { color: '#9b92a6', fontSize: 11, lineHeight: 19, marginTop: 16 }
});
