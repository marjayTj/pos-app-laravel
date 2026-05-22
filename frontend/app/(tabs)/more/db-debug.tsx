import HeaderName from '@/components/header/HeaderName';
import { Button, Card, Input } from '@/components/ui';
import { StoresRepo, getDb } from '@/db';
import { useAuth } from '@/context/auth';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typography } from '@/theme/tokens';

type TableRow = { name: string };
type ColumnRow = { name: string; type: string; pk: number };
type CountRow = { count: number };

const safePositiveInt = (value: string, fallback: number) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return parsed;
};

const appendPredicate = (current: string, predicate: string) => {
  const next = predicate.trim();
  if (!next) return current.trim();
  if (!current.trim()) return next;
  return `${current.trim()} AND ${next}`;
};

const DbDebugScreen = () => {
  const router = useRouter();
  const { user, isAdmin, verifyCurrentPassword } = useAuth();
  const [tableNames, setTableNames] = useState<string[]>([]);
  const [selectedTable, setSelectedTable] = useState('');
  const [columns, setColumns] = useState<ColumnRow[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [defaultStoreId, setDefaultStoreId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [whereSql, setWhereSql] = useState('');
  const [orderBySql, setOrderBySql] = useState('id DESC');
  const [limitInput, setLimitInput] = useState('50');
  const [offsetInput, setOffsetInput] = useState('0');
  const [accessPassword, setAccessPassword] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isVerifyingAccess, setIsVerifyingAccess] = useState(false);
  const [accessError, setAccessError] = useState('');

  const limit = useMemo(() => safePositiveInt(limitInput, 50), [limitInput]);
  const offset = useMemo(() => safePositiveInt(offsetInput, 0), [offsetInput]);
  const hasStoreIdColumn = useMemo(
    () => columns.some((column) => column.name.toLowerCase() === 'store_id'),
    [columns],
  );

  const handleUnlock = () => {
    if (isVerifyingAccess) return;
    setIsVerifyingAccess(true);
    setAccessError('');

    (async () => {
      const ok = await verifyCurrentPassword(accessPassword);
      if (!ok) {
        setAccessError('Invalid password.');
        return;
      }
      setIsUnlocked(true);
      setAccessPassword('');
    })()
      .catch((error) => {
        console.error(error);
        setAccessError('Password verification failed.');
      })
      .finally(() => setIsVerifyingAccess(false));
  };

  const loadTables = useCallback(async () => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    setDefaultStoreId(storeId);

    const tables = await db.getAllAsync<TableRow>(
      `SELECT name
       FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
       ORDER BY name`,
    );
    const names = tables.map((table) => table.name);
    setTableNames(names);
    if (!selectedTable && names.length > 0) {
      setSelectedTable(names[0]);
    }
  }, [selectedTable]);

  const loadRows = useCallback(async () => {
    if (!selectedTable.trim()) return;

    setIsLoading(true);
    setErrorText('');
    try {
      const db = await getDb();
      const tableRef = `"${selectedTable}"`;
      const whereClause = whereSql.trim() ? `WHERE ${whereSql.trim()}` : '';
      const orderClause = orderBySql.trim() ? `ORDER BY ${orderBySql.trim()}` : '';

      const columnRows = await db.getAllAsync<ColumnRow>(`PRAGMA table_info(${tableRef})`);
      setColumns(columnRows);

      const countSql = `SELECT COUNT(*) AS count FROM ${tableRef} ${whereClause}`;
      const countRow = await db.getFirstAsync<CountRow>(countSql);

      const dataSql = `SELECT * FROM ${tableRef} ${whereClause} ${orderClause} LIMIT ? OFFSET ?`;
      const dataRows = await db.getAllAsync<Record<string, unknown>>(dataSql, [limit, offset]);

      setRows(dataRows);
      setTotalCount(Number(countRow?.count ?? 0));
    } catch (error) {
      setRows([]);
      setTotalCount(0);
      setErrorText(error instanceof Error ? error.message : 'Unknown SQL error');
    } finally {
      setIsLoading(false);
    }
  }, [limit, offset, orderBySql, selectedTable, whereSql]);

  useFocusEffect(
    useCallback(() => {
      if (!user || !isAdmin || !isUnlocked) return;
      loadTables().catch((error) => {
        setErrorText(error instanceof Error ? error.message : 'Failed to load tables');
      });
    }, [isAdmin, isUnlocked, loadTables, user]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!user || !isAdmin || !isUnlocked) return;
      if (!selectedTable) return;
      loadRows().catch((error) => {
        setErrorText(error instanceof Error ? error.message : 'Failed to load rows');
      });
    }, [isAdmin, isUnlocked, loadRows, selectedTable, user]),
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <HeaderName title="DB Debug (Temp)" onBack={() => router.push('/(tabs)/more')} />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {!user || !isAdmin ? (
          <Card variant="danger">
            <Text allowFontScaling style={styles.statusTitle}>
              Access Denied
            </Text>
            <Text allowFontScaling style={styles.dangerText}>
              Only owner/admin users can access DB Debug.
            </Text>
          </Card>
        ) : !isUnlocked ? (
          <Card variant="warning" elevated>
            <Text allowFontScaling style={styles.statusTitle}>
              Admin Verification
            </Text>
            <Text allowFontScaling style={styles.warningText}>
              Enter your account password to access DB Debug.
            </Text>
            <Input
              label="Account Password"
              value={accessPassword}
              onChangeText={setAccessPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              errorText={accessError || undefined}
              containerStyle={styles.fieldSpacing}
              accessibilityHint="Required to unlock the database debug tool"
            />
            <Button
              label={isVerifyingAccess ? 'Verifying...' : 'Unlock'}
              variant="secondary"
              loading={isVerifyingAccess}
              onPress={handleUnlock}
              disabled={isVerifyingAccess}
              style={styles.unlockButton}
              textStyle={styles.unlockButtonText}
              accessibilityHint="Verifies admin password"
            />
          </Card>
        ) : (
          <View style={styles.stack}>
            <View>
              <Text allowFontScaling style={styles.sectionTitle}>
                Table
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.tableScroll}
              >
                <View style={styles.tableRow}>
                  {tableNames.map((name) => {
                    const active = name === selectedTable;
                    return (
                      <Pressable
                        key={name}
                        onPress={() => setSelectedTable(name)}
                        accessibilityRole="button"
                        accessibilityLabel={`Select table ${name}`}
                        style={[styles.tableChip, active ? styles.tableChipActive : null]}
                      >
                        <Text
                          allowFontScaling
                          style={[styles.tableChipText, active ? styles.tableChipTextActive : null]}
                        >
                          {name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            <Card elevated>
              <Input
                label="Where"
                value={whereSql}
                onChangeText={setWhereSql}
                placeholder="e.g. store_id = 1 AND payment_method = 'cash'"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityHint="Optional SQL WHERE clause"
              />

              <Input
                label="Order By"
                value={orderBySql}
                onChangeText={setOrderBySql}
                placeholder="e.g. id DESC"
                autoCapitalize="none"
                autoCorrect={false}
                containerStyle={styles.fieldSpacing}
                accessibilityHint="Optional SQL ORDER BY clause"
              />

              <View style={[styles.row, styles.fieldSpacing]}>
                <Input
                  label="Limit"
                  value={limitInput}
                  onChangeText={setLimitInput}
                  keyboardType="number-pad"
                  containerStyle={styles.grow}
                  accessibilityHint="Maximum rows to fetch"
                />
                <Input
                  label="Offset"
                  value={offsetInput}
                  onChangeText={setOffsetInput}
                  keyboardType="number-pad"
                  containerStyle={styles.grow}
                  accessibilityHint="Rows to skip before fetch"
                />
              </View>

              <View style={[styles.row, styles.fieldSpacing]}>
                <Button
                  label="Refresh"
                  onPress={() => loadRows().catch(console.error)}
                  style={styles.grow}
                  accessibilityHint="Reload rows using current filters"
                />
                <Button
                  label="Reset"
                  variant="secondary"
                  onPress={() => {
                    setWhereSql('');
                    setOrderBySql('id DESC');
                    setLimitInput('50');
                    setOffsetInput('0');
                  }}
                  style={styles.grow}
                  accessibilityHint="Resets filter and pagination fields"
                />
              </View>

              {hasStoreIdColumn && defaultStoreId != null ? (
                <Button
                  label={`Add filter: store_id = ${defaultStoreId}`}
                  variant="secondary"
                  onPress={() =>
                    setWhereSql((current) =>
                      appendPredicate(current, `store_id = ${defaultStoreId}`),
                    )
                  }
                  style={styles.fieldSpacing}
                />
              ) : null}
            </Card>

            {errorText ? (
              <Card variant="danger">
                <Text allowFontScaling style={styles.dangerText}>
                  {errorText}
                </Text>
              </Card>
            ) : null}

            <Card>
              <Text
                allowFontScaling
                style={styles.summaryText}
              >{`Rows: ${rows.length} / ${totalCount}`}</Text>
              <Text allowFontScaling style={styles.columnsText}>{`Columns: ${
                columns.map((column) => `${column.name}${column.pk ? ' (PK)' : ''}`).join(', ') ||
                'N/A'
              }`}</Text>
              {isLoading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={colors.brand.primary} />
                  <Text allowFontScaling style={styles.loadingText}>
                    Loading rows...
                  </Text>
                </View>
              ) : null}
            </Card>

            <View style={styles.rowsStack}>
              {rows.map((row, index) => (
                <Card key={`${selectedTable}-${index}`} padding="sm">
                  <Text allowFontScaling style={styles.rowIndex}>{`#${index + 1 + offset}`}</Text>
                  <Text allowFontScaling style={styles.rowJson}>
                    {JSON.stringify(row, null, 2)}
                  </Text>
                </Card>
              ))}

              {!isLoading && rows.length === 0 ? (
                <Card>
                  <Text allowFontScaling style={styles.emptyText}>
                    No rows found for current filter.
                  </Text>
                </Card>
              ) : null}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default DbDebugScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  stack: {
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.text.muted,
    fontFamily: typography.family.semibold,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  tableScroll: {
    marginTop: spacing.xs,
  },
  tableRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingBottom: spacing.xs,
  },
  tableChip: {
    minHeight: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border.strong,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  tableChipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primary,
  },
  tableChipText: {
    color: colors.text.secondary,
    fontFamily: typography.family.medium,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  tableChipTextActive: {
    color: colors.text.inverse,
    fontFamily: typography.family.semibold,
  },
  fieldSpacing: {
    marginTop: spacing.sm,
  },
  unlockButton: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.status.warning,
  },
  unlockButtonText: {
    color: colors.text.primary,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  grow: {
    flex: 1,
  },
  statusTitle: {
    color: colors.text.secondary,
    fontFamily: typography.family.semibold,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  warningText: {
    marginTop: spacing.xs,
    color: colors.status.warning,
    fontFamily: typography.family.regular,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
  },
  dangerText: {
    marginTop: spacing.xs,
    color: colors.status.danger,
    fontFamily: typography.family.regular,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
  },
  summaryText: {
    color: colors.text.secondary,
    fontFamily: typography.family.semibold,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
  },
  columnsText: {
    marginTop: spacing.xs,
    color: colors.text.muted,
    fontFamily: typography.family.regular,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  loadingRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  loadingText: {
    color: colors.text.muted,
    fontFamily: typography.family.medium,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  rowsStack: {
    gap: spacing.xs,
    paddingBottom: spacing.sm,
  },
  rowIndex: {
    color: colors.text.muted,
    fontFamily: typography.family.medium,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  rowJson: {
    marginTop: spacing.xxs,
    color: colors.text.primary,
    fontFamily: typography.family.regular,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  emptyText: {
    color: colors.text.muted,
    fontFamily: typography.family.regular,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
  },
});
