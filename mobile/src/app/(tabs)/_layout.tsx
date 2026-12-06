import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TabLayout() {
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const tabBarWidth = Math.min(width * 0.92, 440);
    const tabBarOffset = (width - tabBarWidth) / 2;

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                animation: 'fade',
                tabBarActiveTintColor: '#A35131',
                tabBarInactiveTintColor: '#8E8E93',
                tabBarStyle: {
                    backgroundColor: '#FFFFFF',
                    height: 68,
                    position: 'absolute',
                    bottom: Platform.OS === 'web' ? 16 : Math.max(insets.bottom, 24) + 12,
                    left: 0,
                    right: 0,
                    marginHorizontal: tabBarOffset,
                    borderRadius: 28,
                    borderTopWidth: 0,
                    boxShadow: '0px 12px 30px rgba(0, 0, 0, 0.12)',
                    elevation: 10,
                    paddingBottom: 6,
                    paddingTop: 8,
                },
                tabBarItemStyle: {
                    flex: 1,
                },
                tabBarLabelStyle: {
                    fontSize: 11,
                    fontWeight: '700',
                    marginTop: 2,
                },
            }}>
            <Tabs.Screen
                name="index"
                options={{
                    title: 'Explore',
                    tabBarIcon: ({ color, focused }) => (
                        <Ionicons name={focused ? 'compass' : 'compass-outline'} size={24} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="saved"
                options={{
                    title: 'Saved',
                    tabBarIcon: ({ color, focused }) => (
                        <Ionicons name={focused ? 'heart' : 'heart-outline'} size={24} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: 'Profile',
                    tabBarIcon: ({ color, focused }) => (
                        <Ionicons name={focused ? 'person' : 'person-outline'} size={24} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="search"
                options={{
                    title: 'Search',
                    tabBarIcon: ({ color, focused }) => (
                        <Ionicons name={focused ? 'search' : 'search-outline'} size={24} color={color} />
                    ),
                }}
            />
        </Tabs>
    );
}
