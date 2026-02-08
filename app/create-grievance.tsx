import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
  Modal,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as FileSystem from 'expo-file-system';
import { supabase } from '@/lib/supabase';
import { Colors } from '@/constants/Colors';
import { Feather } from '@expo/vector-icons';

interface MediaFile {
  uri: string;
  type: 'image' | 'video';
  name: string;
}

const AUTHORITIES = [
  'Administration',
  'Academic Department',
  'Hostel Management',
  'Infrastructure',
  'Security',
  'Library',
  'Cafeteria',
  'IT Support',
  'Health Center',
  'Other',
];

export default function CreateGrievanceScreen() {
  const [description, setDescription] = useState('');
  const [authority, setAuthority] = useState('');
  const [media, setMedia] = useState<MediaFile | null>(null);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showAuthorityModal, setShowAuthorityModal] = useState(false);
  const router = useRouter();

  const requestPermissions = async () => {
    const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
    const { status: mediaStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    const { status: locationStatus } = await Location.requestForegroundPermissionsAsync();

    if (cameraStatus !== 'granted' || mediaStatus !== 'granted') {
      Alert.alert('Permission Required', 'Camera and media library permissions are required');
      return false;
    }

    if (locationStatus === 'granted') {
      try {
        const loc = await Location.getCurrentPositionAsync({});
        setLocation({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
      } catch (error) {
        console.log('Location not available:', error);
      }
    }

    return true;
  };

  const handleSelectMedia = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    Alert.alert(
      'Select Media',
      'Choose an option',
      [
        { text: 'Camera', onPress: () => openCamera() },
        { text: 'Photo Library', onPress: () => openImagePicker() },
        { text: 'Video Library', onPress: () => openVideoPicker() },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const openCamera = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        allowsEditing: true,
        quality: 0.8,
        exif: true, // Include EXIF data (geotagging)
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setMedia({
          uri: asset.uri,
          type: asset.type === 'video' ? 'video' : 'image',
          name: asset.fileName || `media_${Date.now()}.${asset.type === 'video' ? 'mp4' : 'jpg'}`,
        });

        // Try to get location from EXIF or current location
        if (asset.exif?.GPSLatitude && asset.exif?.GPSLongitude) {
          setLocation({
            latitude: asset.exif.GPSLatitude,
            longitude: asset.exif.GPSLongitude,
          });
        }
      }
    } catch (error) {
      console.error('Error opening camera:', error);
      Alert.alert('Error', 'Failed to open camera');
    }
  };

  const openImagePicker = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
        exif: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setMedia({
          uri: asset.uri,
          type: 'image',
          name: asset.fileName || `image_${Date.now()}.jpg`,
        });

        if (asset.exif?.GPSLatitude && asset.exif?.GPSLongitude) {
          setLocation({
            latitude: asset.exif.GPSLatitude,
            longitude: asset.exif.GPSLongitude,
          });
        }
      }
    } catch (error) {
      console.error('Error opening image picker:', error);
      Alert.alert('Error', 'Failed to open image picker');
    }
  };

  const openVideoPicker = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setMedia({
          uri: asset.uri,
          type: 'video',
          name: asset.fileName || `video_${Date.now()}.mp4`,
        });
      }
    } catch (error) {
      console.error('Error opening video picker:', error);
      Alert.alert('Error', 'Failed to open video picker');
    }
  };

  const uploadMediaToSupabase = async (file: MediaFile, userId: string): Promise<string | null> => {
    try {
      console.log('Starting upload - File:', file.name, 'URI:', file.uri);
      
      // Read file as base64 using expo-file-system
      const base64 = await FileSystem.readAsStringAsync(file.uri, {
        encoding: 'base64' as any,
      });

      console.log('File read successfully, base64 length:', base64.length);

      // Convert base64 to Uint8Array (most compatible with React Native)
      const binaryString = atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      console.log('Converted to Uint8Array, size:', bytes.length, 'bytes');

      // Determine content type
      const mimeType = file.type === 'video' ? 'video/mp4' : 
                      file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';

      // Create unique file path
      const fileExt = file.name.split('.').pop() || (file.type === 'video' ? 'mp4' : 'jpg');
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${userId}/${fileName}`;

      console.log('Uploading to path:', filePath, 'in bucket: grievances');
      console.log('Content type:', mimeType);
      console.log('User ID:', userId);

      // Verify user is authenticated
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        throw new Error('User not authenticated');
      }
      console.log('User authenticated:', user.id);

      // Upload to Supabase Storage using Uint8Array
      const { data, error } = await supabase.storage
        .from('grievances')
        .upload(filePath, bytes, {
          contentType: mimeType,
          upsert: false,
          cacheControl: '3600',
        });

      if (error) {
        console.error('Upload error details:', error);
        console.error('Error message:', error.message);
        console.error('Error name:', error.name);
        console.error('Error statusCode:', (error as any).statusCode);
        console.error('Error status:', (error as any).status);
        throw error;
      }

      console.log('Upload successful! Path:', data?.path);

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('grievances')
        .getPublicUrl(filePath);

      console.log('Public URL generated:', urlData.publicUrl);
      return urlData.publicUrl;
    } catch (error: any) {
      console.error('Error uploading media:', error);
      console.error('Error type:', error?.constructor?.name);
      console.error('Error message:', error?.message);
      console.error('Error name:', error?.name);
      
      // More specific error message
      let errorMsg = error?.message || 'Network request failed';
      if (error?.message?.includes('new row violates row-level security') || 
          error?.message?.includes('row-level security')) {
        errorMsg = 'Storage policy error - check bucket policies allow INSERT';
      } else if (error?.message?.includes('Bucket not found') || 
                 error?.message?.includes('does not exist')) {
        errorMsg = 'Storage bucket "grievances" not found';
      } else if (error?.message?.includes('JWT') || 
                 error?.message?.includes('not authenticated')) {
        errorMsg = 'Authentication error - please sign in again';
      } else if (error?.message?.includes('Network request failed')) {
        errorMsg = 'Network error - check internet connection and storage policies';
      }
      
      Alert.alert(
        'Upload Error',
        `Failed to upload media: ${errorMsg}\n\nTroubleshooting:\n1. Run fix_storage_policies.sql in Supabase\n2. Check storage bucket "grievances" exists and is public\n3. Verify you are signed in\n4. Check internet connection`
      );
      return null;
    }
  };

  const handleSubmit = async () => {
    if (!description.trim()) {
      Alert.alert('Error', 'Please provide a description');
      return;
    }

    if (!authority) {
      Alert.alert('Error', 'Please select an authority');
      return;
    }

    setSubmitting(true);

    try {
      // Get current user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError || !user) {
        Alert.alert('Error', 'Please sign in to submit a grievance');
        setSubmitting(false);
        return;
      }

      // Upload media if present
      let mediaUrl: string | null = null;
      if (media) {
        mediaUrl = await uploadMediaToSupabase(media, user.id);
        if (!mediaUrl) {
          Alert.alert('Warning', 'Failed to upload media, but continuing with submission');
        }
      }

      // Prepare grievance data
      const grievanceData: any = {
        user_id: user.id,
        description: description.trim(),
        authority: authority,
        status: 'pending',
        media_url: mediaUrl,
        media_type: media?.type || null,
      };

      // Add location if available
      if (location) {
        grievanceData.latitude = location.latitude;
        grievanceData.longitude = location.longitude;
      }

      // Insert into database
      const { error: insertError } = await supabase
        .from('grievances')
        .insert([grievanceData]);

      if (insertError) {
        console.error('Insert error:', insertError);
        Alert.alert('Error', 'Failed to submit grievance. Please try again.');
        setSubmitting(false);
        return;
      }

      Alert.alert('Success', 'Grievance submitted successfully!', [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      console.error('Error submitting grievance:', error);
      Alert.alert('Error', 'An error occurred. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>New Grievance</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Photo/Video (Optional)</Text>
        {media ? (
          <View style={styles.mediaContainer}>
            {media.type === 'image' ? (
              <Image source={{ uri: media.uri }} style={styles.mediaPreview} />
            ) : (
              <View style={styles.videoPreview}>
                <Feather name="video" size={48} color={Colors.icon} />
                <Text style={styles.videoText}>Video Selected</Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.removeMediaButton}
              onPress={() => setMedia(null)}
            >
              <Feather name="x" size={20} color="#ffffff" />
            </TouchableOpacity>
            {location && (
              <View style={styles.locationBadge}>
                <Feather name="map-pin" size={12} color="#ffffff" />
                <Text style={styles.locationText}>Location Tagged</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.imagePreview}>
            <Text style={styles.imagePlaceholderText}>
              No media selected
            </Text>
          </View>
        )}
        <TouchableOpacity
          style={styles.photoButton}
          onPress={handleSelectMedia}
        >
          <Feather name="camera" size={18} color="#ffffff" style={{ marginRight: 8 }} />
          <Text style={styles.photoButtonText}>
            {media ? 'Change Photo/Video' : 'Select Photo/Video'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Authority Responsible *</Text>
        <TouchableOpacity
          style={styles.input}
          onPress={() => setShowAuthorityModal(true)}
        >
          <Text style={[authority ? styles.inputText : styles.placeholderText]}>
            {authority || 'Select authority...'}
          </Text>
          <Feather name="chevron-down" size={20} color={Colors.icon} />
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Describe your grievance in detail..."
          placeholderTextColor={Colors.icon}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
        />
      </View>

      <TouchableOpacity
        style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.submitButtonText}>Submit Grievance</Text>
        )}
      </TouchableOpacity>

      {/* Authority Selection Modal */}
      <Modal
        visible={showAuthorityModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowAuthorityModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Authority</Text>
              <TouchableOpacity onPress={() => setShowAuthorityModal(false)}>
                <Feather name="x" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={AUTHORITIES}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.authorityItem,
                    authority === item && styles.authorityItemSelected,
                  ]}
                  onPress={() => {
                    setAuthority(item);
                    setShowAuthorityModal(false);
                  }}
                >
                  <Text
                    style={[
                      styles.authorityItemText,
                      authority === item && styles.authorityItemTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                  {authority === item && (
                    <Feather name="check" size={20} color={Colors.primary} />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 24,
    paddingTop: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.text,
  },
  section: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 8,
  },
  imagePreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderStyle: 'dashed',
  },
  imagePlaceholderText: {
    color: Colors.icon,
    fontSize: 14,
  },
  mediaContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  mediaPreview: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    resizeMode: 'cover',
  },
  videoPreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  videoText: {
    marginTop: 8,
    color: Colors.icon,
    fontSize: 14,
  },
  removeMediaButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#ff4444',
    borderRadius: 20,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  locationText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
    marginLeft: 4,
  },
  photoButton: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  photoButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  inputText: {
    color: Colors.text,
    fontSize: 16,
    flex: 1,
  },
  placeholderText: {
    color: Colors.icon,
    fontSize: 16,
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.text,
  },
  authorityItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  authorityItemSelected: {
    backgroundColor: '#f0f7ff',
  },
  authorityItemText: {
    fontSize: 16,
    color: Colors.text,
  },
  authorityItemTextSelected: {
    color: Colors.primary,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    color: Colors.text,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  textArea: {
    minHeight: 120,
    paddingTop: 16,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
