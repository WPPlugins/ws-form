<?php

	class WS_Form_Form_Stat extends WS_Form_Core {

		public $form_id;

		public $table_name;

		public function __construct() {

			global $wpdb;

			$this->table_name = $wpdb->prefix . WS_FORM_DB_TABLE_PREFIX . 'form_stat';

			add_filter('wsf_form_stat_check', array($this, 'form_stat_check'), 10, 1);
		}

		// Add form view
		public function db_add_view() {

			self::db_check_form_id();

			return self::db_add_count('view');
		}

		// Add form save
		public function db_add_save() {

			self::db_check_form_id();

			return self::db_add_count('save');
		}

		// Add form submit
		public function db_add_submit() {

			self::db_check_form_id();

			return self::db_add_count('submit');
		}

		// Add count
		public function db_add_count($type) {

			self::db_check_form_id();

			if(!apply_filters('wsf_form_stat_check', $this->form_id)) { return true; };

			global $wpdb;

			$time_bounds = self::db_get_time_bounds();

			// Get existing record
			$sql = sprintf("SELECT id, count_view, count_save, count_submit FROM %s WHERE form_id = %u AND date_added >= '%s' AND date_added < '%s' LIMIT 1;", $this->table_name, $this->form_id, date('Y-m-d H:i:s', $time_bounds['start']), date('Y-m-d H:i:s', $time_bounds['finish']));
			$row = $wpdb->get_row($sql);
			if(is_null($row)) {

				// Build SQL - New record
				switch($type) {

					case 'view' :
					case 'save' :
					case 'submit' :

						$sql = sprintf("INSERT INTO %s (date_added, form_id, count_%s) VALUES ('%s', %u, 1);", $this->table_name, esc_sql($type), WS_Form_Common::get_mysql_date(), $this->form_id);
						break;

					default :

						$sql = false;
				}

				// Create record
				if($sql !== false) {

					$rows_inserted = $wpdb->query($sql);

					if($rows_inserted == 0) { parent::db_throw_error(__('Unable to insert stats record.', 'ws-form')); }
					if($rows_inserted === false) { parent::db_throw_error(__('Stats record insert failed.', 'ws-form')); }

					$this->id = $wpdb->insert_id;

				} else {

					return false;
				}

			} else {

				// Build SQL - Existing record
				$this->id = $row->id;
				
				switch($type) {

					case 'view' :
					case 'save' :
					case 'submit' :

						$sql = sprintf('UPDATE %1$s SET count_%2$s = (count_%2$s + 1) WHERE id = %3$u LIMIT 1', $this->table_name, esc_sql($type), $this->id);
						break;

					default :

						$sql = false;
				}

				// Update record
				if($sql !== false) {

					$rows_updated = $wpdb->query($sql);

					if($rows_updated == 0) { parent::db_throw_error(__('Stats record not found.', 'ws-form')); }
					if($rows_updated === false) { parent::db_throw_error(__('Stats record update failed.', 'ws-form')); }

				} else {

					parent::db_throw_error(__('Invalid stats count type.', 'ws-form'));
				}
			}

			return true;
		}

		// Delete stats records
		public function db_delete() {

			self::db_check_form_id();

			global $wpdb;

			// Delete
			$sql = sprintf("DELETE FROM %s WHERE form_id = %u;", $this->table_name, $this->form_id);
			if($wpdb->query($sql) === false) { parent::db_throw_error(__('Error deleting stats', 'ws-form')); }

			return true;
		}

		// Get counts
		public function db_get_counts() {

			self::db_check_form_id();

			global $wpdb;

			// Get totals
			$sql = sprintf("SELECT SUM(count_view) AS count_view_total, SUM(count_save) AS count_save_total, SUM(count_submit) AS count_submit_total FROM %s WHERE form_id = %u;", $this->table_name, $this->form_id);
			$row = $wpdb->get_row($sql);
			if(!is_null($row)) {

				$count_view_total = $row->count_view_total;
				$count_save_total = $row->count_save_total;
				$count_submit_total = $row->count_submit_total;

			} else {

				$count_view_total = 0;
				$count_save_total = 0;
				$count_submit_total = 0;
			}

			return array(

				'count_view' => $count_view_total,
				'count_save' => $count_save_total,
				'count_submit' => $count_submit_total
			);
		}

		// Get date data started collecting
		public function db_get_date_since() {

			self::db_check_form_id();

			global $wpdb;

			// Get totals
			$sql = sprintf("SELECT date_added FROM %s WHERE form_id = %u ORDER BY date_added LIMIT 1;", $this->table_name, $this->form_id);
			$date_added = $wpdb->get_var($sql);

			$return_value = is_null($date_added) ? false : date_i18n(get_option('date_format'), strtotime(get_date_from_gmt($date_added)));

			return $return_value;
		}

		// Get time bounds
		public function db_get_time_bounds() {

			// Get midnight to midnight of current date in GMT format
			$date_time_local_start = strtotime(get_gmt_from_date(date('Y-m-d 00:00:00', current_time('timestamp', 0))));
			$date_time_local_finish = strtotime('+1 day', $date_time_local_start);

			return(array('start' => $date_time_local_start, 'finish' => $date_time_local_finish));
		}

		// Check form_id
		public function db_check_form_id() {

			if($this->form_id <= 0) { parent::db_throw_error(__('Invalid form ID', 'ws-form')); }

			return true;
		}

		// Check to see whether stat record should be created
		public function form_stat_check($form_id) {

			// Do not log if superadmin, admin, author, editor, contributor
			if(current_user_can('edit_posts')) { return false; }

			return true;
		}
	}
