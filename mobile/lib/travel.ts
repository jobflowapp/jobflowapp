import * as Location from "expo-location";
import { Linking, Platform } from "react-native";

import { round2 } from "./format";
import { driveMinutes } from "./tax";

export type DriveEstimate = { miles: number; minutes: number };

function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earth = 3958.8;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return earth * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export async function estimateDrive(address: string): Promise<DriveEstimate | { error: string }> {
  const query = address.trim();
  if (!query) return { error: "Add a site address to estimate the drive." };
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      return { error: "Location is off. Enter miles yourself, or allow location while using Prelix." };
    }
    const here = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const places = await Location.geocodeAsync(query);
    const place = places[0];
    if (!place) return { error: "That address didn't resolve. Enter miles manually." };
    const roadMiles = haversineMiles(here.coords.latitude, here.coords.longitude, place.latitude, place.longitude) * 1.25;
    const miles = round2(roadMiles);
    return { miles, minutes: driveMinutes(miles) };
  } catch {
    return { error: "Couldn't estimate the drive. Enter miles manually." };
  }
}

export function openAppleMaps(address: string): Promise<void> {
  const destination = encodeURIComponent(address.trim());
  const url =
    Platform.OS === "ios"
      ? `http://maps.apple.com/?daddr=${destination}&dirflg=d`
      : `https://maps.apple.com/?daddr=${destination}&dirflg=d`;
  return Linking.openURL(url);
}
