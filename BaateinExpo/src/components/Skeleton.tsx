import React from "react";
import { View, StyleSheet } from "react-native";
import { useAppTheme } from "@/context/ThemeContext";

export default function Skeleton({width="100%",height=14,radius=8,style}:any){const {colors}=useAppTheme();return <View style={[styles.base,{width,height,borderRadius:radius,backgroundColor:colors.gray200},style]}/>;}
export function FeedSkeleton(){const {colors}=useAppTheme();return <View style={{paddingHorizontal:16}}>{[1,2].map(n=><View key={n} style={[styles.card,{backgroundColor:colors.surface,borderColor:colors.gray200}]}><View style={{flexDirection:"row",alignItems:"center",gap:10,marginBottom:14}}><Skeleton width={42} height={42} radius={21}/><View style={{flex:1,gap:7}}><Skeleton width="42%"/><Skeleton width="26%" height={10}/></View></View><Skeleton height={260} radius={12}/><View style={{gap:8,marginTop:14}}><Skeleton width="35%"/><Skeleton width="90%"/><Skeleton width="65%"/></View></View>)}</View>}
const styles=StyleSheet.create({base:{overflow:"hidden"},card:{padding:14,borderWidth:1,borderRadius:14,marginBottom:18}});
