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
  personal: { enabled: true, kind: 'Playing', activity: 'Ali Studio', details: 'أعمل على شيء رهيب', image: '' },
  astro: { enabled: true, kind: 'Playing', activity: 'ASTRO AI', details: 'Always here to help', image: '' }
};
const types = [
  { value: 'Playing', label: 'يلعب' },
  { value: 'Watching', label: 'يشاهد' },
  { value: 'Listening', label: 'يستمع' },
  { value: 'Competing', label: 'يتنافس' }
];

export default function App() {
  const [tab, setTab] = useState('personal');
  const [profiles, setProfiles] = useState(defaults);
  const [apiUrl, setApiUrl] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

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
        }
        const token = await SecureStore.getItemAsync('ali-studio-astro-token');
        if (token) setApiToken(token);
      } catch {
        Alert.alert('تنبيه', 'تعذر تحميل بعض الإعدادات المحفوظة.');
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
      await AsyncStorage.setItem(STORE_KEY, JSON.stringify({ ...profiles, apiUrl }));
      await SecureStore.setItemAsync('ali-studio-astro-token', apiToken);
      Alert.alert('تم الحفظ', 'حفظنا إعدادات الحسابين على جهازك.');
    } catch {
      Alert.alert('ما ضبط الحفظ', 'تأكد من مساحة الجهاز وحاول مرة ثانية.');
    }
  };

  const chooseImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('نحتاج إذن الصور', 'اسمح للتطبيق بالوصول للصور عشان تختار صورة النشاط.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85
    });
    if (!result.canceled && result.assets?.[0]?.uri) update('image', result.assets[0].uri);
  };

  const sendAstro = async () => {
    if (!apiUrl.trim() || !apiToken.trim()) {
      Alert.alert('بيانات ناقصة', 'حط رابط API الخاص ببوت ASTRO ومفتاح الاتصال.');
      return;
    }
    setBusy(true);
    try {
      const base = apiUrl.trim().replace(/\/$/, '');
      const response = await fetch(base + '/api/astro/presence', {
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
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'HTTP ' + response.status);
      Alert.alert('تم الإرسال', data.message || 'وصلت إعدادات النشاط إلى ASTRO.');
    } catch (error) {
      Alert.alert('تعذر الاتصال', error.message || 'تأكد من الرابط ومن تشغيل API في البوت.');
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) {
    return <SafeAreaView style={s.root}><StatusBar style="light" /><View style={s.loading}><ActivityIndicator color={PURPLE} size="large" /><Text style={s.muted}>جاري تجهيز Ali Studio...</Text></View></SafeAreaView>;
  }

  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <Text style={s.brand}>ALI STUDIO</Text>
        <Text style={s.sub}>مركز التحكم بالنشاط</Text>

        <View style={s.tabs}>
          <Pressable onPress={() => setTab('personal')} style={[s.tab, tab === 'personal' && s.active]}>
            <Text style={s.tabText}>حسابي الشخصي</Text>
          </Pressable>
          <Pressable onPress={() => setTab('astro')} style={[s.tab, tab === 'astro' && s.active]}>
            <Text style={s.tabText}>ASTRO</Text>
          </Pressable>
        </View>

        <View style={s.card}>
          <Text style={s.heading}>{tab === 'personal' ? 'تخصيص حسابك' : 'تخصيص ASTRO'}</Text>
          <Text style={s.muted}>كل حساب له إعداداته المستقلة.</Text>

          <View style={s.line}>
            <Text style={s.label}>تفعيل النشاط</Text>
            <Switch value={current.enabled} onValueChange={v => update('enabled', v)} trackColor={{ true: PURPLE }} />
          </View>

          <Text style={s.label}>نوع النشاط</Text>
          <View style={s.types}>
            {types.map(item => (
              <Pressable key={item.value} onPress={() => update('kind', item.value)}
                style={[s.type, current.kind === item.value && s.typeOn]}>
                <Text style={s.typeText}>{item.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={s.label}>اسم النشاط</Text>
          <TextInput style={s.input} value={current.activity}
            onChangeText={v => update('activity', v)} placeholder="اكتب اسم النشاط"
            placeholderTextColor="#81788e" textAlign="right" />

          <Text style={s.label}>التفاصيل</Text>
          <TextInput style={[s.input, s.multiline]} value={current.details}
            onChangeText={v => update('details', v)} placeholder="وش ودك يظهر تحت النشاط؟"
            placeholderTextColor="#81788e" textAlign="right" multiline />

          <Text style={s.label}>صورة المعاينة</Text>
          <Pressable style={s.upload} onPress={chooseImage}>
            <Text style={s.uploadText}>＋ اختر صورة من الاستديو</Text>
          </Pressable>
          {current.image ? (
            <View style={s.imageRow}>
              <Image source={{ uri: current.image }} style={s.chosenImage} />
              <Pressable onPress={() => update('image', '')}><Text style={s.remove}>إزالة الصورة</Text></Pressable>
            </View>
          ) : <Text style={s.hint}>الصورة للمعاينة داخل التطبيق.</Text>}
        </View>

        {tab === 'astro' && (
          <View style={s.card}>
            <Text style={s.heading}>ربط البوت</Text>
            <Text style={s.muted}>اربط التطبيق بواجهة API الموجودة على استضافة ASTRO.</Text>
            <Text style={s.label}>رابط API الأساسي</Text>
            <TextInput style={s.input} value={apiUrl} onChangeText={setApiUrl}
              placeholder="https://your-domain.com" placeholderTextColor="#81788e"
              autoCapitalize="none" keyboardType="url" textAlign="left" />
            <Text style={s.label}>مفتاح الاتصال</Text>
            <TextInput style={s.input} value={apiToken} onChangeText={setApiToken}
              placeholder="API Token" placeholderTextColor="#81788e"
              autoCapitalize="none" secureTextEntry textAlign="left" />
            <Text style={s.hint}>المفتاح يُحفظ في التخزين الآمن على جهازك. لا تشاركه مع أحد.</Text>
          </View>
        )}

        <View style={s.card}>
          <Text style={s.heading}>معاينة النشاط</Text>
          <View style={s.preview}>
            {current.image ? <Image source={{ uri: current.image }} style={s.previewImage} /> : <View style={s.avatar}><Text style={s.avatarText}>{tab === 'astro' ? 'A' : 'ع'}</Text></View>}
            <View style={s.previewBody}>
              <Text style={s.previewTitle}>{types.find(t => t.value === current.kind)?.label} {current.activity || '—'}</Text>
              <Text style={s.previewDetails}>{current.details || ' '}</Text>
              <Text style={s.small}>{current.enabled ? 'النشاط مفعّل' : 'النشاط متوقف'} · {tab === 'astro' ? 'ASTRO' : 'حسابي الشخصي'}</Text>
            </View>
          </View>
        </View>

        <Pressable style={s.save} onPress={save}>
          <Text style={s.saveText}>حفظ الإعدادات</Text>
        </Pressable>
        {tab === 'astro' && (
          <Pressable style={[s.send, busy && s.disabled]} onPress={sendAstro} disabled={busy}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.sendText}>إرسال الإعدادات إلى ASTRO</Text>}
          </Pressable>
        )}

        <Text style={s.note}>
          تنبيه: التطبيق يحفظ إعدادات حسابك الشخصي ويعرض معاينتها، لكن Discord ما يتيح تغيير Rich Presence للحساب الشخصي رسميًا من أندرويد. إعدادات ASTRO تُرسل عبر API، ويلزم تشغيل المسار /api/astro/presence في البوت حتى يستقبلها.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#090711' },
  page: { padding: 20, paddingBottom: 42 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  brand: { color: '#fff', fontSize: 27, fontWeight: '900', letterSpacing: 3, textAlign: 'left' },
  sub: { color: PURPLE, fontSize: 13, marginTop: 5, marginBottom: 22, textAlign: 'right' },
  tabs: { flexDirection: 'row-reverse', backgroundColor: '#171321', padding: 5, borderRadius: 14, marginBottom: 16 },
  tab: { flex: 1, padding: 13, alignItems: 'center', borderRadius: 10, minHeight: 46, justifyContent: 'center' },
  active: { backgroundColor: '#6d3bc1' },
  tabText: { color: '#fff', fontWeight: '800' },
  card: { backgroundColor: '#15111f', borderColor: '#30243f', borderWidth: 1, borderRadius: 18, padding: 17, marginBottom: 15 },
  heading: { color: '#fff', fontSize: 19, fontWeight: '800', textAlign: 'right' },
  muted: { color: '#9b93a8', fontSize: 12, marginTop: 6, textAlign: 'right' },
  line: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginVertical: 13 },
  label: { color: '#e0d8eb', fontSize: 13, fontWeight: '700', marginTop: 14, marginBottom: 8, textAlign: 'right' },
  types: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  type: { borderWidth: 1, borderColor: '#453653', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, minHeight: 42, justifyContent: 'center' },
  typeOn: { backgroundColor: '#6d3bc1', borderColor: PURPLE },
  typeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  input: { backgroundColor: '#0d0a14', borderWidth: 1, borderColor: '#392d48', borderRadius: 10, padding: 13, color: '#fff', minHeight: 48 },
  multiline: { minHeight: 82, textAlignVertical: 'top' },
  upload: { borderWidth: 1, borderColor: PURPLE, borderStyle: 'dashed', borderRadius: 12, padding: 15, alignItems: 'center', backgroundColor: '#211630', minHeight: 48, justifyContent: 'center' },
  uploadText: { color: '#d9c3ff', fontWeight: '700' },
  imageRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 14, marginTop: 12 },
  chosenImage: { width: 64, height: 64, borderRadius: 12 },
  remove: { color: '#ff7777', fontSize: 12, fontWeight: '700' },
  hint: { color: '#93899f', fontSize: 11, marginTop: 8, lineHeight: 17, textAlign: 'right' },
  preview: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, backgroundColor: '#0d0a14', padding: 14, borderRadius: 12, marginTop: 12 },
  avatar: { width: 54, height: 54, borderRadius: 14, backgroundColor: PURPLE, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 24, fontWeight: '900' },
  previewImage: { width: 54, height: 54, borderRadius: 12 },
  previewBody: { flex: 1 },
  previewTitle: { color: '#fff', fontWeight: '800', textAlign: 'right' },
  previewDetails: { color: '#bdb4ca', fontSize: 12, marginTop: 4, textAlign: 'right' },
  small: { color: '#777', fontSize: 10, marginTop: 6, textAlign: 'right' },
  save: { backgroundColor: PURPLE, padding: 16, borderRadius: 13, alignItems: 'center', minHeight: 50, justifyContent: 'center' },
  saveText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  send: { backgroundColor: '#37234e', borderWidth: 1, borderColor: PURPLE, padding: 15, borderRadius: 13, alignItems: 'center', minHeight: 50, justifyContent: 'center', marginTop: 10 },
  sendText: { color: '#fff', fontWeight: '800' },
  disabled: { opacity: 0.6 },
  note: { color: '#9b92a6', fontSize: 11, lineHeight: 19, marginTop: 16, textAlign: 'right' }
});
