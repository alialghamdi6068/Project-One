import React,{useEffect,useState} from 'react';
import {SafeAreaView,View,Text,TextInput,Pressable,ScrollView,Switch,StyleSheet} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {StatusBar} from 'expo-status-bar';
const purple='#9b5cff';
export default function App(){
 const [profile,setProfile]=useState('My Profile'); const [enabled,setEnabled]=useState(true);
 const [kind,setKind]=useState('Playing'); const [activity,setActivity]=useState('Ali Studio'); const [state,setState]=useState('Developing something cool'); const [image,setImage]=useState(''); const [server,setServer]=useState('');
 useEffect(()=>{AsyncStorage.getItem('ali-studio-settings').then(v=>{if(v){const d=JSON.parse(v);setEnabled(d.enabled??true);setKind(d.kind||'Playing');setActivity(d.activity||'Ali Studio');setState(d.state||'Developing something cool');setImage(d.image||'');setServer(d.server||'')}}).catch(()=>{});},[]);
 const save=async()=>{await AsyncStorage.setItem('ali-studio-settings',JSON.stringify({enabled,kind,activity,state,image,server}));};
 return <SafeAreaView style={s.root}><StatusBar style="light"/><ScrollView contentContainerStyle={s.page}>
 <Text style={s.brand}>ALI STUDIO</Text><Text style={s.sub}>PRESENCE CONTROL CENTER</Text>
 <View style={s.tabs}>{['My Profile','ASTRO'].map(x=><Pressable key={x} onPress={()=>setProfile(x)} style={[s.tab,profile===x&&s.active]}><Text style={s.tabText}>{x}</Text></Pressable>)}</View>
 <View style={s.card}><Text style={s.heading}>{profile}</Text><Text style={s.muted}>Customize your Discord activity preview</Text>
 <View style={s.line}><Text style={s.label}>Enable presence</Text><Switch value={enabled} onValueChange={setEnabled} trackColor={{true:purple}}/></View>
 <Text style={s.label}>Activity type</Text><View style={s.types}>{['Playing','Watching','Listening','Competing'].map(x=><Pressable key={x} onPress={()=>setKind(x)} style={[s.type,kind===x&&s.typeOn]}><Text style={s.typeText}>{x}</Text></Pressable>)}</View>
 <Text style={s.label}>Activity name</Text><TextInput style={s.input} value={activity} onChangeText={setActivity} placeholder="Activity name" placeholderTextColor="#777"/>
 <Text style={s.label}>Details</Text><TextInput style={s.input} value={state} onChangeText={setState} placeholder="What are you doing?" placeholderTextColor="#777"/>
 <Text style={s.label}>Image URL</Text><TextInput style={s.input} value={image} onChangeText={setImage} placeholder="https://..." placeholderTextColor="#777" autoCapitalize="none"/>
 {profile==='ASTRO'&&<><Text style={s.label}>ASTRO Server URL</Text><TextInput style={s.input} value={server} onChangeText={setServer} placeholder="https://your-api.example" placeholderTextColor="#777" autoCapitalize="none"/></>}
 </View>
 <View style={s.card}><Text style={s.heading}>Preview</Text><View style={s.preview}><View style={s.dot}/><View style={{flex:1}}><Text style={s.previewTitle}>{kind} {activity||'—'}</Text><Text style={s.muted}>{state||' '}</Text><Text style={s.small}>{enabled?'Presence enabled':'Presence disabled'} · {profile}</Text></View></View></View>
 <Pressable style={s.save} onPress={save}><Text style={s.saveText}>Save settings</Text></Pressable>
 <Text style={s.note}>Note: Android cannot officially change a personal Discord Rich Presence directly. My Profile requires an official desktop RPC companion on your own computer. ASTRO settings are saved locally; a matching bot API is required for remote updates.</Text>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:'#090711'},page:{padding:22,paddingBottom:40},brand:{color:'#fff',fontSize:27,fontWeight:'900',letterSpacing:3},sub:{color:'#9b5cff',fontSize:10,letterSpacing:2,marginTop:5,marginBottom:24},tabs:{flexDirection:'row',backgroundColor:'#171321',padding:5,borderRadius:14,marginBottom:18},tab:{flex:1,padding:13,alignItems:'center',borderRadius:10},active:{backgroundColor:'#6d3bc1'},tabText:{color:'#fff',fontWeight:'700'},card:{backgroundColor:'#15111f',borderColor:'#30243f',borderWidth:1,borderRadius:18,padding:18,marginBottom:16},heading:{color:'#fff',fontSize:19,fontWeight:'800'},muted:{color:'#9b93a8',fontSize:12,marginTop:5},line:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginVertical:18},label:{color:'#d9d2e4',fontSize:13,fontWeight:'700',marginTop:14,marginBottom:8},types:{flexDirection:'row',flexWrap:'wrap',gap:7},type:{borderWidth:1,borderColor:'#453653',paddingVertical:9,paddingHorizontal:12,borderRadius:10},typeOn:{backgroundColor:'#6d3bc1',borderColor:purple},typeText:{color:'#fff',fontSize:12},input:{backgroundColor:'#0d0a14',borderWidth:1,borderColor:'#392d48',borderRadius:10,padding:13,color:'#fff'},preview:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#0d0a14',padding:14,borderRadius:12,marginTop:12},dot:{width:38,height:38,borderRadius:12,backgroundColor:purple},previewTitle:{color:'#fff',fontWeight:'800'},small:{color:'#777',fontSize:10,marginTop:6},save:{backgroundColor:purple,padding:16,borderRadius:13,alignItems:'center'},saveText:{color:'#fff',fontWeight:'900',fontSize:15},note:{color:'#8d8499',fontSize:11,lineHeight:18,marginTop:18}});
