import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Colors } from '@/constants/Colors';
import { extractRegNumber } from '@/lib/gemini';

function normalizeReg(s: string): string {
  return s.trim().toUpperCase().replace(/[\s\-_]/g, '');
}

export default function SignupScreen() {
  const [fullName, setFullName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [idCardUri, setIdCardUri] = useState<string | null>(null);
  const [extractedRegNumber, setExtractedRegNumber] = useState<string | null>(null);
  const [extractingRegNumber, setExtractingRegNumber] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const pickIdCard = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow access to photos to upload your ID card.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setIdCardUri(asset.uri);
      setExtractedRegNumber(null);

      if (asset.base64) {
        setExtractingRegNumber(true);
        try {
          const extracted = await extractRegNumber(asset.base64);
          if (extracted) {
            setRegNumber(extracted);
            setExtractedRegNumber(extracted);
          } else {
            // Extraction failed but image uploaded - allow manual entry
            setExtractedRegNumber(null);
            Alert.alert(
              'Could not auto-read Reg No',
              'We couldn\'t automatically find the registration number. Please enter it manually in the field above. Make sure it matches what\'s on your ID card.',
              [{ text: 'OK' }]
            );
          }
        } catch (e) {
          // Error occurred but allow manual entry
          setExtractedRegNumber(null);
          const msg = e instanceof Error ? e.message : 'Failed to read ID card';
          Alert.alert(
            'Auto-read failed',
            `${msg}\n\nYou can still enter your registration number manually. Make sure it matches your ID card.`,
            [{ text: 'OK' }]
          );
        } finally {
          setExtractingRegNumber(false);
        }
      } else {
        // No base64 - allow manual entry
        setExtractedRegNumber(null);
      }
    }
  };

  const proceedWithSignup = async () => {
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      // 1. Check if registration number is already used by another user (via Supabase RPC)
      const { data: regAvailable, error: regError } = await supabase.rpc(
        'check_reg_number_available',
        { reg_no: regNumber.trim() }
      );
      if (regError) {
        setLoading(false);
        Alert.alert(
          'Could not verify registration number',
          regError.message +
            '\n\nFix: In Supabase run supabase/add-check-reg-function.sql in SQL Editor, then wait 1–2 min or restart the project (Settings → Restart).'
        );
        return;
      }
      if (regAvailable === false) {
        setLoading(false);
        Alert.alert(
          'Registration number already used',
          'This registration number is already registered. Each student can only have one account.'
        );
        return;
      }

      // 2. Sign up with Supabase
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, reg_number: regNumber },
        },
      });

      if (error) {
        setLoading(false);
        const isRateLimit =
          error.message?.toLowerCase().includes('rate limit') ||
          error.message?.toLowerCase().includes('rate_limit');
        if (isRateLimit) {
          Alert.alert(
            'Too Many Attempts',
            'Email rate limit exceeded. Either wait a few minutes and try again, or in Supabase Dashboard go to Authentication → Providers → Email and turn OFF "Confirm email" to skip confirmation emails (recommended for development).'
          );
        } else {
          Alert.alert('Sign Up Error', error.message);
        }
        return;
      }

      if (data.user) {
        const { error: profileError } = await supabase
          .from('profiles')
          .upsert(
            {
              id: data.user.id,
              full_name: fullName,
              reg_number: regNumber.trim(),
            },
            { onConflict: 'id' }
          );

        if (profileError) {
          setLoading(false);
          Alert.alert(
            'Profile Error',
            profileError.message +
              '\n\nEnsure your Supabase profiles table has RLS policy: "Users can insert/update their own row (auth.uid() = id)."'
          );
          return;
        }

        Alert.alert('Success', 'Account created successfully!', [
          {
            text: 'OK',
            onPress: () => router.replace('/(auth)/login'),
          },
        ]);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong';
      Alert.alert('Sign Up Error', message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async () => {
    if (!fullName || !regNumber || !email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (!idCardUri) {
      Alert.alert('Error', 'Please upload your ID card image');
      return;
    }

    // If we successfully extracted a reg number, verify it matches what user typed
    if (extractedRegNumber) {
      const normalizedTyped = normalizeReg(regNumber);
      const normalizedExtracted = normalizeReg(extractedRegNumber);
      
      if (normalizedTyped !== normalizedExtracted) {
        Alert.alert(
          'Verification failed',
          `The registration number you entered (${regNumber}) does not match what we read from your ID card (${extractedRegNumber}).\n\nPlease use the auto-filled value or upload a clearer photo.`
        );
        return;
      }
      // Match confirmed - proceed with signup
      proceedWithSignup();
    } else {
      // No extraction - warn user but allow proceed (they entered manually)
      Alert.alert(
        'Manual entry',
        'We couldn\'t automatically read your registration number. Please ensure the number you entered matches exactly what\'s shown on your ID card.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Continue',
            onPress: proceedWithSignup,
          },
        ]
      );
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          <View style={styles.headerBlock}>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Sign up to get started</Text>
          </View>

          <View style={styles.formCard}>
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              placeholderTextColor={Colors.icon}
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
            />

            <TextInput
              style={styles.input}
              placeholder="Registration Number (Reg No)"
              placeholderTextColor={Colors.icon}
              value={regNumber}
              onChangeText={setRegNumber}
              autoCapitalize="characters"
            />

            <Text style={styles.label}>ID card (photo of your ID with Reg No visible)</Text>
            <TouchableOpacity
              style={[styles.uploadButton, extractingRegNumber && styles.buttonDisabled]}
              onPress={pickIdCard}
              disabled={extractingRegNumber}
            >
              <Text style={styles.uploadButtonText}>
                {idCardUri ? 'Change ID card image' : 'Upload ID card image'}
              </Text>
            </TouchableOpacity>
            {extractingRegNumber ? (
              <View style={styles.extractingRow}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.extractingText}>Reading registration number…</Text>
              </View>
            ) : null}
            {idCardUri && !extractingRegNumber ? (
              <Image source={{ uri: idCardUri }} style={styles.idCardPreview} resizeMode="cover" />
            ) : null}

            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={Colors.icon}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />

            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor={Colors.icon}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
            />

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleSignUp}
              disabled={loading}
            >
              <Text style={styles.buttonText}>
                {loading ? 'Creating Account...' : 'Create Account'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.linkButton}
              onPress={() => router.push('/(auth)/login')}
            >
              <Text style={styles.linkText}>
                Already have an account? Sign In
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    flexGrow: 1,
    paddingVertical: 24,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  headerBlock: {
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: Colors.icon,
    textAlign: 'center',
  },
  formCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: Colors.text,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  label: {
    fontSize: 14,
    color: Colors.text,
    marginBottom: 8,
    fontWeight: '500',
  },
  uploadButton: {
    backgroundColor: '#e2e8f0',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  uploadButtonText: {
    color: Colors.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  extractingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
    paddingVertical: 8,
  },
  extractingText: {
    fontSize: 14,
    color: Colors.icon,
  },
  idCardPreview: {
    width: '100%',
    height: 160,
    borderRadius: 12,
    marginBottom: 16,
    backgroundColor: '#f1f5f9',
  },
  button: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  linkButton: {
    marginTop: 20,
    alignItems: 'center',
  },
  linkText: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: '500',
  },
});
