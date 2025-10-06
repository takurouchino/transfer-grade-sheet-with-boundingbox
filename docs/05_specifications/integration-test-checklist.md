# 統合テストチェックリスト

**作成日**: 2025年10月5日  
**Phase**: Phase 5 統合テスト

---

## 1. データベーステスト

### 1.1 テーブル存在確認
- [ ] companies
- [ ] user_profiles
- [ ] uploaded_files
- [ ] acceptance_standards
- [ ] measurement_locations
- [ ] appearance_inspection_items
- [ ] acceptance_inspection_records
- [ ] dimension_measurement_results
- [ ] appearance_inspection_results
- [ ] system_config
- [ ] audit_logs

### 1.2 インデックス確認
- [ ] すべてのテーブルにインデックスが作成されている
- [ ] 外部キー列にインデックスがある
- [ ] JSONB列にGINインデックスがある

### 1.3 RLS確認
- [ ] すべてのテーブルでRLSが有効
- [ ] ポリシーが正しく設定されている

### 1.4 データ整合性
- [ ] 外部キー制約が正しく動作する
- [ ] UNIQUE制約が正しく動作する
- [ ] CHECK制約が正しく動作する

---

## 2. APIテスト

### 2.1 測定箇所API
- [ ] GET /api/measurement-locations?standard_id=xxx
- [ ] POST /api/measurement-locations
- [ ] GET /api/measurement-locations/[id]
- [ ] PATCH /api/measurement-locations/[id]
- [ ] DELETE /api/measurement-locations/[id]
- [ ] POST /api/measurement-locations/reorder

### 2.2 外観検査項目API
- [ ] GET /api/appearance-items?standard_id=xxx
- [ ] POST /api/appearance-items
- [ ] GET /api/appearance-items/[id]
- [ ] PATCH /api/appearance-items/[id]
- [ ] DELETE /api/appearance-items/[id]

### 2.3 寸法測定結果API
- [ ] GET /api/dimension-results?record_id=xxx
- [ ] POST /api/dimension-results/batch
- [ ] PATCH /api/dimension-results/[id]

### 2.4 外観検査結果API
- [ ] GET /api/appearance-results?record_id=xxx
- [ ] POST /api/appearance-results/batch
- [ ] PATCH /api/appearance-results/[id]

### 2.5 CSVインポート/エクスポートAPI
- [ ] POST /api/master-data/import
- [ ] GET /api/master-data/export
- [ ] GET /api/master-data/template

### 2.6 検査記録API
- [ ] GET /api/inspection-records
- [ ] POST /api/inspection-records（マスタ選択版）
- [ ] GET /api/inspection-records/[id]
- [ ] PUT /api/inspection-records/[id]

### 2.7 OCR API
- [ ] POST /api/ocr/extract-v2

---

## 3. UIコンポーネントテスト

### 3.1 検査記録作成フロー
- [ ] 新規作成ウィザードが表示される
- [ ] マスタ一覧が取得される
- [ ] マスタを選択できる
- [ ] 選択したマスタの詳細が表示される
- [ ] 検査記録が作成される
- [ ] 詳細画面に遷移する

### 3.2 OCR操作パネル
- [ ] ドラッグ&ドロップでファイルアップロード
- [ ] ファイル選択ダイアログでファイルアップロード
- [ ] ファイル形式チェックが動作する
- [ ] ファイルサイズチェックが動作する
- [ ] プレビューが表示される
- [ ] OCR処理が実行される
- [ ] プログレスバーが表示される
- [ ] OCR結果サマリーが表示される

### 3.3 基本情報セクション
- [ ] 8列のテーブルが表示される
- [ ] OCRデータが表示される
- [ ] マスタデータが表示される
- [ ] アクション区分が表示される
- [ ] 照合結果で色分けされる
- [ ] 不一致項目が赤色表示される
- [ ] 信頼度が表示される
- [ ] FBアイコンが表示される

### 3.4 寸法測定結果セクション
- [ ] 動的な列数のテーブルが表示される
- [ ] 容器数に応じた行数が表示される
- [ ] 測定値が表示される
- [ ] 範囲内の値が緑色表示される
- [ ] 範囲外の値が赤色表示される
- [ ] セルをダブルクリックで編集できる
- [ ] 編集後、再判定される
- [ ] 手動修正マークが表示される
- [ ] 容器ごとの判定が表示される

### 3.5 外観検査結果セクション
- [ ] 動的な列数のテーブルが表示される
- [ ] 検査結果が表示される
- [ ] 合格が緑色表示される
- [ ] 不合格が赤色表示される
- [ ] ドロップダウンで変更できる
- [ ] 容器ごとの判定が表示される

### 3.6 測定箇所管理
- [ ] 測定箇所一覧が表示される
- [ ] 測定箇所を追加できる
- [ ] 測定箇所を編集できる
- [ ] 測定箇所を削除できる
- [ ] ドラッグ&ドロップで並び替えできる
- [ ] 並び順が保存される

### 3.7 CSVインポート/エクスポート
- [ ] CSVインポートモーダルが開く
- [ ] CSVファイルを選択できる
- [ ] プレビューが表示される
- [ ] バリデーションエラーが表示される
- [ ] インポートが実行される
- [ ] エクスポートモーダルが開く
- [ ] オプションを選択できる
- [ ] CSVがダウンロードされる
- [ ] テンプレートがダウンロードされる

---

## 4. 統合フローテスト

### 4.1 完全なフロー（正常系）
- [ ] Step 1: 管理者がマスタデータを登録
- [ ] Step 2: 検査者が検査記録を作成（マスタ選択）
- [ ] Step 3: ファイルをアップロード
- [ ] Step 4: OCR処理を実行
- [ ] Step 5: 結果を確認（色分け表示）
- [ ] Step 6: 必要に応じて手動修正
- [ ] Step 7: FB情報を入力
- [ ] Step 8: 承認者が承認

### 4.2 マスタ編集フロー
- [ ] マスタを編集（測定箇所追加）
- [ ] 新しい検査記録を作成
- [ ] OCRで新しい測定箇所が抽出される
- [ ] UIに新しい列が表示される

### 4.3 CSV一括登録フロー
- [ ] CSVテンプレートをダウンロード
- [ ] Excelで編集
- [ ] CSVインポート
- [ ] エラーがないことを確認
- [ ] マスタ一覧で確認

---

## 5. エラーケーステスト

### 5.1 マスタ関連
- [ ] マスタが見つからない場合のエラー処理
- [ ] 重複グレードの作成を防止
- [ ] 測定箇所のコード重複を防止

### 5.2 検査記録関連
- [ ] マスタ未選択で検査記録作成を防止
- [ ] ファイル未アップロードでOCR実行を防止
- [ ] 承認済み記録の編集を防止

### 5.3 OCR関連
- [ ] 対応外ファイル形式のエラー処理
- [ ] ファイルサイズ超過のエラー処理
- [ ] OCR失敗時のエラー処理
- [ ] JSON解析失敗時のエラー処理

---

## 6. パフォーマンステスト

### 6.1 レスポンスタイム
- [ ] ページ読み込み: 2秒以内
- [ ] API レスポンス: 500ms以内
- [ ] OCR処理: 30秒以内/ファイル

### 6.2 大量データ
- [ ] 100容器の検査記録が表示できる
- [ ] 30箇所の測定箇所が表示できる
- [ ] スクロールがスムーズ

---

## 7. セキュリティテスト

### 7.1 認証
- [ ] 未認証でAPIアクセスが拒否される
- [ ] 未認証でページアクセスが拒否される

### 7.2 認可
- [ ] viewerが編集できない
- [ ] operatorがマスタ編集できない
- [ ] inspectorが承認できる
- [ ] adminがすべて操作できる

### 7.3 RLS
- [ ] 他人のファイルにアクセスできない
- [ ] RLSポリシーが正しく動作する

---

**テスト実施者:** _____________  
**テスト日:** _____________  
**結果:** 合格 / 不合格 / 保留
