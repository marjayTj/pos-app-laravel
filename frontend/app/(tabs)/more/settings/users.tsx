import HeaderName from '@/components/header/HeaderName';
import { StoresRepo, UsersRepo, type UserRole, getDb } from '@/db';
import { useAuth } from '@/context/auth';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type UserRow = {
  id: number;
  store_id: number;
  name: string;
  username: string;
  email: string | null;
  role: UserRole;
  is_active: number;
  created_at: string;
  updated_at: string | null;
};

const roles: UserRole[] = ['cashier', 'admin', 'owner'];

const nextRole = (role: UserRole): UserRole => {
  if (role === 'cashier') return 'admin';
  if (role === 'admin') return 'owner';
  return 'cashier';
};

const UsersSettingsScreen = () => {
  const router = useRouter();
  const { user, isAdmin } = useAuth();
  const [storeId, setStoreId] = useState<number | null>(null);
  const [rows, setRows] = useState<UserRow[]>([]);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [role, setRole] = useState<UserRole>('cashier');
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const activeCount = useMemo(
    () => rows.filter((row) => Number(row.is_active) === 1).length,
    [rows],
  );
  const isEditing = editingUserId != null;

  const resetForm = useCallback(() => {
    setEditingUserId(null);
    setName('');
    setUsername('');
    setEmail('');
    setPassword('');
    setRole('cashier');
    setIsPasswordVisible(false);
  }, []);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const db = await getDb();
      const defaultStoreId = await StoresRepo.getDefaultId(db);
      setStoreId(defaultStoreId);
      const data = await UsersRepo.listByStore(db, defaultStoreId);
      setRows(data as UserRow[]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!user || !isAdmin) return;
      loadUsers().catch(console.error);
    }, [isAdmin, loadUsers, user]),
  );

  const handleSave = () => {
    if (isSaving || !storeId || !name.trim() || !username.trim()) return;
    if (!isEditing && !password.trim()) {
      setNotice('Password is required for new users.');
      return;
    }
    setIsSaving(true);
    setNotice(null);

    (async () => {
      const db = await getDb();
      if (isEditing) {
        const targetUserId = editingUserId;
        if (targetUserId == null) return;
        await UsersRepo.update(
          db,
          targetUserId,
          {
            name: name.trim(),
            username: username.trim(),
            email: email.trim() || null,
            role,
            password_hash: password.trim() || undefined,
          },
          storeId,
        );
        setNotice('User updated.');
      } else {
        await UsersRepo.create(db, {
          store_id: storeId,
          name: name.trim(),
          username: username.trim(),
          email: email.trim() || null,
          password_hash: password.trim(),
          role,
          is_active: 1,
        });
        setNotice('User saved.');
      }
      resetForm();
      await loadUsers();
    })()
      .catch((error) => {
        console.error(error);
        const message = String(error ?? '');
        if (message.includes('UNIQUE')) {
          setNotice('Username already exists for this store.');
        } else {
          setNotice(isEditing ? 'Failed to update user.' : 'Failed to save user.');
        }
      })
      .finally(() => setIsSaving(false));
  };

  const handleEdit = useCallback((row: UserRow) => {
    setEditingUserId(row.id);
    setName(row.name);
    setUsername(row.username);
    setEmail(row.email ?? '');
    setPassword('');
    setRole(row.role);
    setIsPasswordVisible(false);
    setNotice('Editing user. Leave password blank to keep existing password.');
  }, []);

  const handleToggleActive = (row: UserRow) => {
    if (!storeId) return;
    (async () => {
      const db = await getDb();
      const nextActive = Number(row.is_active) === 1 ? 0 : 1;
      await UsersRepo.setActive(db, row.id, nextActive, storeId);
      await loadUsers();
    })().catch(console.error);
  };

  const handleCycleRole = (row: UserRow) => {
    if (!storeId) return;
    (async () => {
      const db = await getDb();
      await UsersRepo.update(db, row.id, { role: nextRole(row.role) }, storeId);
      await loadUsers();
    })().catch(console.error);
  };

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Users" onBack={() => router.back()} />

      {!user || !isAdmin ? (
        <View className="flex-1 px-4 py-3">
          <View className="rounded-xl border border-red-200 bg-red-50 p-3">
            <Text className="text-xs font-semibold uppercase text-red-800">Access Denied</Text>
            <Text className="mt-1 text-[12px] text-red-700">
              Only owner/admin users can access User Settings.
            </Text>
          </View>
        </View>
      ) : (
        <ScrollView className="flex-1 px-4 py-3">
          <View className="mb-3 rounded-xl border border-blue-200 bg-blue-50 p-3">
            <Text className="text-xs font-semibold uppercase text-blue-800">Users Summary</Text>
            <Text className="mt-1 text-[12px] text-blue-900">{`Total: ${rows.length}`}</Text>
            <Text className="mt-1 text-[12px] text-blue-900">{`Active: ${activeCount}`}</Text>
          </View>

          <View className="rounded-xl border border-gray-200 bg-white p-3">
            <Text className="mb-2 text-xs font-semibold uppercase text-gray-600">
              {isEditing ? 'Update User' : 'Create User'}
            </Text>

            <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
              placeholder="Full name"
              placeholderTextColor="#94a3b8"
            />

            <Text className="mb-1 mt-2 text-[11px] font-semibold uppercase text-gray-500">
              Username
            </Text>
            <TextInput
              value={username}
              onChangeText={setUsername}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
              placeholder="username"
              placeholderTextColor="#94a3b8"
            />

            <Text className="mb-1 mt-2 text-[11px] font-semibold uppercase text-gray-500">
              Email
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
              placeholder="Optional email"
              placeholderTextColor="#94a3b8"
            />

            <Text className="mb-1 mt-2 text-[11px] font-semibold uppercase text-gray-500">
              Password
            </Text>
            <View className="relative">
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!isPasswordVisible}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 pr-10 text-xs text-gray-900"
                placeholder={isEditing ? 'Leave blank to keep existing password' : 'Enter password'}
                placeholderTextColor="#94a3b8"
              />
              <Pressable
                onPress={() => setIsPasswordVisible((prev) => !prev)}
                className="absolute bottom-0 right-0 top-0 w-10 items-center justify-center"
              >
                <MaterialIcons
                  name={isPasswordVisible ? 'visibility-off' : 'visibility'}
                  size={18}
                  color="#64748b"
                />
              </Pressable>
            </View>

            <Text className="mb-1 mt-2 text-[11px] font-semibold uppercase text-gray-500">
              Role
            </Text>
            <View className="flex-row gap-2">
              {roles.map((option) => {
                const selected = option === role;
                return (
                  <Pressable
                    key={`new-role-${option}`}
                    onPress={() => setRole(option)}
                    className={`rounded-full px-3 py-1.5 ${
                      selected ? 'bg-custom-green' : 'bg-gray-200'
                    }`}
                  >
                    <Text className={`text-xs ${selected ? 'text-white' : 'text-gray-700'}`}>
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {notice ? (
              <View className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2">
                <Text className="text-[11px] font-medium text-blue-800">{notice}</Text>
              </View>
            ) : null}

            <View className="mt-3 flex-row gap-2">
              <Pressable
                onPress={() => loadUsers().catch(console.error)}
                disabled={isLoading}
                className={`rounded-lg px-4 py-2.5 ${isLoading ? 'bg-gray-300' : 'bg-gray-600'}`}
              >
                <Text className="text-center text-xs font-semibold text-white">
                  {isLoading ? 'Loading...' : 'Refresh'}
                </Text>
              </Pressable>
              {isEditing ? (
                <Pressable
                  onPress={() => {
                    resetForm();
                    setNotice('Edit canceled.');
                  }}
                  className="rounded-lg bg-gray-200 px-4 py-2.5"
                >
                  <Text className="text-center text-xs font-semibold text-gray-700">Cancel</Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={handleSave}
                disabled={
                  isSaving || !name.trim() || !username.trim() || (!isEditing && !password.trim())
                }
                className={`flex-1 rounded-lg py-2.5 ${
                  isSaving || !name.trim() || !username.trim() || (!isEditing && !password.trim())
                    ? 'bg-gray-300'
                    : 'bg-custom-green'
                }`}
              >
                <Text className="text-center text-xs font-semibold text-white">
                  {isSaving ? 'Saving...' : isEditing ? 'Update User' : 'Save User'}
                </Text>
              </Pressable>
            </View>
          </View>

          <View className="mt-3 gap-2 pb-8">
            {rows.map((row) => (
              <View
                key={`user-${row.id}`}
                className="rounded-xl border border-gray-200 bg-white p-3"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-semibold text-gray-900">{row.name}</Text>
                  <Text
                    className={`text-[11px] font-semibold ${
                      Number(row.is_active) === 1 ? 'text-green-700' : 'text-gray-500'
                    }`}
                  >
                    {Number(row.is_active) === 1 ? 'ACTIVE' : 'INACTIVE'}
                  </Text>
                </View>
                <Text className="mt-1 text-[11px] text-gray-700">{`@${row.username}`}</Text>
                <Text className="mt-1 text-[11px] text-gray-600">{`Role: ${row.role}`}</Text>
                <Text className="mt-1 text-[11px] text-gray-500">{`Email: ${row.email ?? 'N/A'}`}</Text>

                <View className="mt-2 flex-row gap-2">
                  <Pressable
                    onPress={() => handleEdit(row)}
                    className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5"
                  >
                    <Text className="text-[11px] font-semibold text-emerald-700">Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleCycleRole(row)}
                    className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5"
                  >
                    <Text className="text-[11px] font-semibold text-blue-700">Change Role</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleToggleActive(row)}
                    className="rounded-full border border-gray-300 bg-gray-100 px-3 py-1.5"
                  >
                    <Text className="text-[11px] font-semibold text-gray-700">
                      {Number(row.is_active) === 1 ? 'Deactivate' : 'Activate'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
            {rows.length === 0 ? (
              <View className="rounded-xl border border-gray-200 bg-white p-3">
                <Text className="text-xs text-gray-500">No users yet.</Text>
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

export default UsersSettingsScreen;
