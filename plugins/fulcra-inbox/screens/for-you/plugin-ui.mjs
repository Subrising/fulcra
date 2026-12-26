// Browser stand-in for the host UI kit. The app's dictation is not here; the phone keyboard has its own microphone.
import { Text, View } from "react-native";
export { FlatList, ScrollView, TextInput } from "react-native";
export const PanSurface = View;
export const PanScrollView = View;
export const Icon = () => null;
export const Loading = () => null;
export const Markdown = Text;
export const copyText = async () => {};
