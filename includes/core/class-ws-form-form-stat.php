<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	// All stats are stored in UTC
	class WS_Form_Form_Stat extends WS_Form_Core {

		public $id;
		public $form_id;
		public $date_ranges;

		public $counts_cache = false;

		public function __construct() {

			global $wpdb;

			// Form stat check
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

			// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- All hooks prefixed with wsf_
			if(!apply_filters('wsf_form_stat_add_count', true)) { return true; };

			global $wpdb;

			$time_bounds = self::db_get_time_bounds();

			// Get existing record
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom database table
			$row = $wpdb->get_row($wpdb->prepare(

				"SELECT id, count_view, count_save, count_submit FROM {$wpdb->prefix}wsf_form_stat WHERE form_id = %d AND date_added >= %s AND date_added < %s LIMIT 1;",
				$this->form_id,
				gmdate('Y-m-d H:i:s', $time_bounds['start']),
				gmdate('Y-m-d H:i:s', $time_bounds['finish'])
			));
			if(is_null($row)) {

				// Build SQL - New record
				switch($type) {

					case 'view' :

						// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Custom database table
						$rows_inserted = $wpdb->insert(
							"{$wpdb->prefix}wsf_form_stat",
							array(
								'date_added' => WS_Form_Common::get_mysql_date(),
								'form_id' => $this->form_id,
								'count_view' => 1,
							),
							array( '%s', '%d', '%d' )
						);

						break;

					case 'save' :

						// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Custom database table
						$rows_inserted = $wpdb->insert(
							"{$wpdb->prefix}wsf_form_stat",
							array(
								'date_added' => WS_Form_Common::get_mysql_date(),
								'form_id' => $this->form_id,
								'count_save' => 1,
							),
							array( '%s', '%d', '%d' )
						);

						break;

					case 'submit' :

						// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Custom database table
						$rows_inserted = $wpdb->insert(
							"{$wpdb->prefix}wsf_form_stat",
							array(
								'date_added' => WS_Form_Common::get_mysql_date(),
								'form_id' => $this->form_id,
								'count_submit' => 1,
							),
							array( '%s', '%d', '%d' )
						);

						break;

					default :

						parent::db_throw_error(__('Invalid stats count type.', 'ws-form'));
				}

				if($rows_inserted === 0) { parent::db_throw_error(__('Unable to insert stats record.', 'ws-form')); }
				if($rows_inserted === false) { parent::db_wpdb_handle_error(__('Stats record insert failed.', 'ws-form')); }

				$this->id = $wpdb->insert_id;

				return true;

			} else {

				// Build SQL - Existing record
				$this->id = $row->id;
				
				switch($type) {

					case 'view' :

						// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom database table
						$rows_updated = $wpdb->query($wpdb->prepare(

							"UPDATE {$wpdb->prefix}wsf_form_stat SET count_view = (count_view + 1) WHERE id = %d LIMIT 1",
							$this->id
						));

						break;

					case 'save' :

						// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom database table
						$rows_updated = $wpdb->query($wpdb->prepare(

							"UPDATE {$wpdb->prefix}wsf_form_stat SET count_save = (count_save + 1) WHERE id = %d LIMIT 1",
							$this->id
						));

						break;

					case 'submit' :

						// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom database table
						$rows_updated = $wpdb->query($wpdb->prepare(

							"UPDATE {$wpdb->prefix}wsf_form_stat SET count_submit = (count_submit + 1) WHERE id = %d LIMIT 1",
							$this->id
						));

						break;

					default :

						parent::db_throw_error(__('Invalid stats count type.', 'ws-form'));
				}

				if($rows_updated === 0) { parent::db_throw_error(__('Stats record not found.', 'ws-form')); }
				if($rows_updated === false) { parent::db_wpdb_handle_error(__('Stats record update failed.', 'ws-form')); }

				return true;
			}
		}

		// Delete stats records
		public function db_delete() {

			self::db_check_form_id();

			global $wpdb;

			// Delete
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom database table
			$delete_result = $wpdb->delete(
				"{$wpdb->prefix}wsf_form_stat",
				array( 'form_id' => $this->form_id ),
				array( '%d' )
			);

			if($delete_result === false) { 
				parent::db_wpdb_handle_error(__('Error deleting stats', 'ws-form')); 
			}

			return true;
		}

		// Get counts
		public function db_get_counts() {

			self::db_check_form_id();

			global $wpdb;

			// Get totals
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom database table
			$row = $wpdb->get_row($wpdb->prepare(

				"SELECT SUM(count_view) AS count_view_total, SUM(count_save) AS count_save_total, SUM(count_submit) AS count_submit_total FROM {$wpdb->prefix}wsf_form_stat WHERE form_id = %d;",
				$this->form_id
			));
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

		// Get counts cached
		public function db_get_counts_cached() {

			self::db_check_form_id();

			if($this->counts_cache === false) {

				global $wpdb;

				// Build count cache
				$this->counts_cache = array();

				// Get counts for each form
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom database table
				$rows = $wpdb->get_results(

					"SELECT form_id, SUM(count_view) AS count_view_total, SUM(count_save) AS count_save_total, SUM(count_submit) AS count_submit_total FROM {$wpdb->prefix}wsf_form_stat GROUP BY form_id;"
				);

				if(is_null($rows)) {

					return array(

						'count_view' => 0,
						'count_save' => 0,
						'count_submit' => 0
					);
				}

				foreach($rows as $row) {

					$this->counts_cache[absint($row->form_id)] = array(

						'count_view' => absint($row->count_view_total),
						'count_save' => absint($row->count_save_total),
						'count_submit' => absint($row->count_submit_total)
					);
				}
			}

			return isset($this->counts_cache[$this->form_id]) ? $this->counts_cache[$this->form_id] : array(

				'count_view' => 0,
				'count_save' => 0,
				'count_submit' => 0
			);
		}

		// Get date data started collecting
		public function db_get_date_since() {

			self::db_check_form_id();

			global $wpdb;

			// Get totals
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom database table
			$date_added = $wpdb->get_var($wpdb->prepare(

				"SELECT date_added FROM {$wpdb->prefix}wsf_form_stat WHERE form_id = %d ORDER BY date_added LIMIT 1;",
				$this->form_id
			));

			$return_value = is_null($date_added) ? false : date_i18n(get_option('date_format'), strtotime(get_date_from_gmt($date_added)));

			return $return_value;
		}

		// Get time bounds
		public function db_get_time_bounds() {

			// Get local time midnight
			$local_date_midnight = WS_Form_Common::wp_version_at_least('5.3') ? wp_date('Y-m-d 00:00:00') : gmdate('Y-m-d 00:00:00', current_time('timestamp'));

			// Get UTC time
			$utc_of_local_date_midnight = get_gmt_from_date($local_date_midnight);

			// Start is local time midnight in UTC
			$date_time_local_start = strtotime($utc_of_local_date_midnight);

			// Finish is 24 hours ahead
			$date_time_local_finish = strtotime('+1 day', $date_time_local_start);

			return(array('start' => $date_time_local_start, 'finish' => $date_time_local_finish));
		}

		// Check form_id
		public function db_check_form_id() {

			if(absint($this->form_id) === 0) { parent::db_throw_error(__('Invalid form ID (WS_Form_Form_Stat | db_check_form_id)', 'ws-form')); }

			return true;
		}

		// Get chart data - By time
		public function db_get_chart_data_time($time_from_utc = false, $time_to_utc = false) {

			// Get daily statistics
			$daily = self::db_get_daily($time_from_utc, $time_to_utc);
			if(empty($daily)) { return false; }

			// Build chart data from daily statistics
			$chart_data_labels = array();
			$chart_data_dataset_count_view = array();
			$chart_data_dataset_count_save = array();
			$chart_data_dataset_count_submit = array();
			$count_view_total = 0;
			$count_save_total = 0;
			$count_submit_total = 0;

			foreach($daily as $day) {

				$chart_data_labels[] = gmdate('M j', strtotime($day['date']));
				$chart_data_dataset_count_view[] = $day['count_view'];
				$chart_data_dataset_count_save[] = $day['count_save'];
				$chart_data_dataset_count_submit[] = $day['count_submit'];

				$count_view_total += $day['count_view'];
				$count_save_total += $day['count_save'];
				$count_submit_total += $day['count_submit'];
			}

			// No activity in range
			if(
				($count_view_total === 0) &&
				($count_save_total === 0) &&
				($count_submit_total === 0)
			) {
				return false;
			}

			return array(

				'labels' => $chart_data_labels,

				'datasets' => array(

					array(

						'label' 			=> sprintf('%s (%s)', __('Submissions', 'ws-form'), number_format($count_submit_total)),
						'borderColor' 		=> '#002E5F',
						'borderWidth' 		=> 2,
						'pointRadius' 		=> 2,
						'backgroundColor' 	=> 'rgba(0, 46, 95, 0.5)',
						'fill' 				=> true,
						'data' 				=> $chart_data_dataset_count_submit,
						'pointRadius'		=> 1,
						'pointHitRadius'	=> 5
					),

					array(

						'label' 			=> sprintf('%s (%s)', __('Saves', 'ws-form'), number_format($count_save_total)),
						'borderColor' 		=> '#2A9E1A',
						'borderWidth' 		=> 2,
						'pointRadius' 		=> 2,
						'backgroundColor' 	=> 'rgba(42, 158, 26, 0.25)',
						'fill' 				=> true,
						'data' 				=> $chart_data_dataset_count_save,
						'pointRadius'		=> 1,
						'pointHitRadius'	=> 5
					),

					array(

						'label' 			=> sprintf('%s (%s)', __('Views', 'ws-form'), number_format($count_view_total)),
						'borderColor' 		=> '#39D',
						'borderWidth' 		=> 2,
						'pointRadius' 		=> 2,
						'backgroundColor' 	=> 'rgba(51, 153, 221, 0.25)',
						'fill' 				=> true,
						'data' 				=> $chart_data_dataset_count_view,
						'pointRadius'		=> 1,
						'pointHitRadius'	=> 5
					)
				)
			);
		}

		// Get daily statistics
		public function db_get_daily($time_from_utc = false, $time_to_utc = false) {

			global $wpdb;

			$where_array = array();

			// Form ID
			if($this->form_id > 0) { $where_array[] = sprintf('form_id = %u', $this->form_id); }

			// Time from
			if($time_from_utc !== false) { $where_array[] = sprintf('date_added >= \'%s\'', gmdate('Y-m-d H:i:s', $time_from_utc)); }

			// Time to
			if($time_to_utc !== false) { $where_array[] = sprintf('date_added < \'%s\'', gmdate('Y-m-d H:i:s', $time_to_utc)); }

			// Build WHERE SQL
			$where_sql = (count($where_array) > 0) ? ' WHERE ' . implode(' AND ', $where_array) : '';

			// Determine date range bounds
			$date_added_from = ($time_from_utc !== false) ? $time_from_utc : false;
			$date_added_to = ($time_to_utc !== false) ? $time_to_utc : false;

			if(($date_added_from === false) || ($date_added_to === false)) {

				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,PluginCheck.Security.DirectDB.UnescapedDBParameter -- Custom database table
				$date_range_row = $wpdb->get_row(

					// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared, WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Where SQL already escaped
					"SELECT MIN(date_added) AS date_added_from, MAX(date_added) AS date_added_to FROM {$wpdb->prefix}wsf_form_stat{$where_sql};"
				);

				if(
					is_null($date_range_row) ||
					is_null($date_range_row->date_added_from) ||
					is_null($date_range_row->date_added_to)
				) {

					// No stats available — can still return zero-filled days if from date is known
					if($date_added_from === false) {

						return array();
					}

					if($date_added_to === false) {

						$date_added_to = time();
					}

				} else {

					if($date_added_from === false) {

						$date_added_from = strtotime($date_range_row->date_added_from);
					}

					if($date_added_to === false) {

						$date_added_to = time();
					}
				}
			}

			// Get form stat data
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,PluginCheck.Security.DirectDB.UnescapedDBParameter -- Custom database table
			$form_stats = $wpdb->get_results(

				// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared, WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Already prepared above
				"SELECT date_added, count_view, count_save, count_submit FROM {$wpdb->prefix}wsf_form_stat{$where_sql} ORDER BY date_added;"
			);

			// Build form stat array keyed by local date
			$form_stat_array = array();
			if(!is_null($form_stats)) {

				foreach($form_stats as $form_stat) {

					$date_added_local = get_date_from_gmt($form_stat->date_added, 'Y-m-d');
					if(isset($form_stat_array[$date_added_local])) {

						// Accumulate (This is intentionally coded this way to overcome a PHP ZEND_FETCH_DIM_RW bug)
						$stat_obj = $form_stat_array[$date_added_local];
						$stat_obj->count_view += $form_stat->count_view;
						$stat_obj->count_save += $form_stat->count_save;
						$stat_obj->count_submit += $form_stat->count_submit;
						$form_stat_array[$date_added_local] = $stat_obj;

					} else {

						$form_stat_array[$date_added_local] = $form_stat;
					}
				}
			}

			$date_added_from_local = get_date_from_gmt(gmdate('Y-m-d H:i:s', $date_added_from), 'Y-m-d');
			$date_added_to_local = get_date_from_gmt(gmdate('Y-m-d H:i:s', $date_added_to), 'Y-m-d');

			// Build daily array (include zero days)
			$daily = array();
			$day_index = 0;
			do {

				$date_added_current_local = gmdate('Y-m-d', strtotime($date_added_from_local) + ($day_index * 86400));

				if(isset($form_stat_array[$date_added_current_local])) {

					$form_stat = $form_stat_array[$date_added_current_local];
					$daily[] = array(

						'date' => $date_added_current_local,
						'count_view' => (int) $form_stat->count_view,
						'count_save' => (int) $form_stat->count_save,
						'count_submit' => (int) $form_stat->count_submit
					);

				} else {

					$daily[] = array(

						'date' => $date_added_current_local,
						'count_view' => 0,
						'count_save' => 0,
						'count_submit' => 0
					);
				}

				$day_index++;

			} while($date_added_current_local != $date_added_to_local);

			return $daily;
		}

		// Get chart data - By totals
		public function db_get_chart_data_total($time_from_utc = false, $time_to_utc = false) {

			global $wpdb;

			$where_array = array();

			// Form ID
			if($this->form_id > 0) { $where_array[] = sprintf('form_id = %u', $this->form_id); }

			// Time from
			if($time_from_utc !== false) { $where_array[] = sprintf('date_added >= \'%s\'', gmdate('Y-m-d H:i:s', $time_from_utc)); }

			// Time to
			if($time_to_utc !== false) { $where_array[] = sprintf('date_added < \'%s\'', gmdate('Y-m-d H:i:s', $time_to_utc)); }

			// Build WHERE SQL
			$where_sql = (count($where_array) > 0) ? ' WHERE ' . implode(' AND ', $where_array) : '';

			// Get form stat data
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,PluginCheck.Security.DirectDB.UnescapedDBParameter -- Custom database table
			$form_stats = $wpdb->get_row(

				// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared, WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Already prepared above
				"SELECT SUM(count_view) AS count_view, SUM(count_save) AS count_save, SUM(count_submit) AS count_submit FROM {$wpdb->prefix}wsf_form_stat{$where_sql} ORDER BY date_added;"
			);

			if(is_null($form_stats)) { return false; }

			// Build form stat array
			$count_view_total = $form_stats->count_view;
			if(empty($count_view_total)) { $count_view_total = 0; }
			$count_save_total = $form_stats->count_save;
			if(empty($count_save_total)) { $count_save_total = 0; }
			$count_submit_total = $form_stats->count_submit;
			if(empty($count_submit_total)) { $count_submit_total = 0; }

			if(
				($count_view_total === 0) &&
				($count_save_total === 0) &&
				($count_submit_total === 0)

			) { return false; }

			// Build final data
			$chart_data = array(

				'labels' => array(__('Total Counts', 'ws-form')),

				'datasets' => array(

					array(

						'label' 			=> sprintf('%s (%s)', __('Submissions', 'ws-form'), number_format($count_submit_total)),
						'borderColor' 		=> '#002E5F',
						'borderWidth' 		=> 2,
						'pointRadius' 		=> 2,
						'backgroundColor' 	=> 'rgba(0, 46, 95, 0.5)',
						'fill' 				=> true,
						'data' 				=> array($count_submit_total)
					),

					array(

						'label' 			=> sprintf('%s (%s)', __('Saves', 'ws-form'), number_format($count_save_total)),
						'borderColor' 		=> '#2A9E1A',
						'borderWidth' 		=> 2,
						'pointRadius' 		=> 2,
						'backgroundColor' 	=> 'rgba(42, 158, 26, 0.25)',
						'fill' 				=> true,
						'data' 				=> array($count_save_total)
					),

					array(

						'label' 			=> sprintf('%s (%s)', __('Views', 'ws-form'), number_format($count_view_total)),
						'borderColor' 		=> '#39D',
						'borderWidth' 		=> 2,
						'pointRadius' 		=> 2,
						'backgroundColor' 	=> 'rgba(51, 153, 221, 0.25)',
						'fill' 				=> true,
						'data' 				=> array($count_view_total)
					)
				)
			);

			return $chart_data;
		}

		// Check to see whether stat record should be created
		public function form_stat_check($return_value = true) {

			// Do not log if stats are disabled
			if(WS_Form_Common::option_get('disable_form_stats')) { return false; }

			// If we are not allowing admin stats, then do not log if superadmin, admin, author, editor, contributor
			if(
				!WS_Form_Common::option_get('admin_form_stats') &&
				WS_Form_Common::can_user('edit_posts')
			) {
				return false;
			}

			return $return_value;
		}

		// Get report form statistics data - By time
		public function report_form_statistics_get_data_process($time_from_utc = false, $time_to_utc = false) {

			global $wpdb;

			$where_array = array();

			// Form ID
			if($this->form_id > 0) { $where_array[] = sprintf('form_id = %u', $this->form_id); }

			// Time from
			if($time_from_utc !== false) { $where_array[] = sprintf('date_added >= \'%s\'', gmdate('Y-m-d H:i:s', $time_from_utc)); }

			// Time to
			if($time_to_utc !== false) { $where_array[] = sprintf('date_added < \'%s\'', gmdate('Y-m-d H:i:s', $time_to_utc)); }

			// Build WHERE SQL
			$where_sql = (count($where_array) > 0) ? ' WHERE ' . implode(' AND ', $where_array) : '';

			// Get form stat data
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,PluginCheck.Security.DirectDB.UnescapedDBParameter -- Custom database table
			$form_stats = $wpdb->get_results(

				// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- WHERE SQL is escaped
				"SELECT date_added, count_view, count_save, count_submit FROM {$wpdb->prefix}wsf_form_stat{$where_sql};"
			);

			// Build form stat array
			$count_view_total = 0;
			$count_save_total = 0;
			$count_submit_total = 0;

			if(!is_null($form_stats)) {

				foreach($form_stats as $form_stat) {

					// Totals
					$count_view_total += $form_stat->count_view;
					$count_save_total += $form_stat->count_save;
					$count_submit_total += $form_stat->count_submit;
				}
			}

			return array(

				'count_view_total' => $count_view_total,
				'count_save_total' => $count_save_total,
				'count_submit_total' => $count_submit_total
			);
		}

		// Build date ranges
		public function date_ranges_init() {

			$this->date_ranges = array(

				'today'	=>	array(

					'label' 	=> __('Today', 'ws-form'),
					'time_from'	=> '0 days',
					'time_to'	=> '0 days',
					'type'		=> 'bar',
					'data'		=> 'total'
				),

				'yesterday'	=>	array(

					'label' 	=> __('Yesterday', 'ws-form'),
					'time_from'	=> '-1 days',
					'time_to'	=> '-1 days',
					'type'		=> 'bar',
					'data'		=> 'total'
				),

				'last_7_days'	=>	array(

					'label' 	=> __('Last 7 Days', 'ws-form'),
					'time_from'	=> '-7 days',
					'time_to'	=> '-1 day',
					'type'		=> 'line',
					'data'		=> 'time'
				),

				'last_30_days'	=>	array(

					'label' 	=> __('Last 30 Days', 'ws-form'),
					'time_from'	=> '-30 days',
					'time_to'	=> '-1 day',
					'type'		=> 'line',
					'data'		=> 'time'
				),

				'last_60_days'	=>	array(

					'label' 	=> __('Last 60 Days', 'ws-form'),
					'time_from'	=> '-60 days',
					'time_to'	=> '-1 day',
					'type'		=> 'line',
					'data'		=> 'time'
				),

				'last_90_days'	=>	array(

					'label' 	=> __('Last 90 Days', 'ws-form'),
					'time_from'	=> '-90 days',
					'time_to'	=> '-1 day',
					'type'		=> 'line',
					'data'		=> 'time'
				),

				'month_to_date'	=>	array(

					'label' 	=> __('Month To Date', 'ws-form'),
					'time_from'	=> 'first day of this month',
					'time_to'	=> false,
					'type'		=> 'line',
					'data'		=> 'time'
				),

				'last_month'	=>	array(

					'label' 	=> __('Last Month', 'ws-form'),
					'time_from'	=> 'first day of last month',
					'time_to'	=> 'last day of last month',
					'type'		=> 'line',
					'data'		=> 'time'
				),

				'year_to_date'	=>	array(

					'label' 	=> __('Year To Date', 'ws-form'),
					'time_from'	=> 'first day of january',
					'time_to'	=> false,
					'type'		=> 'line',
					'data'		=> 'time'
				),

				'last_year'	=>	array(

					'label' 	=> __('Last Year', 'ws-form'),
					'time_from'	=> 'first day of january last year',
					'time_to'	=> 'last day of december last year',
					'type'		=> 'line',
					'data'		=> 'time'
				)
			);
		}

		// Get UTC time from
		public function get_utc_time_from($offset, $format = 'Y-m-d H:i:s', $display = false) {

			// Get local time midnight today
			$time_from_local = wp_date('Y-m-d 00:00:00');

			// Get local time from
			$time_from_offset = strtotime($offset, strtotime($time_from_local));

			if($display) {

				return gmdate($format, $time_from_offset);

			} else {

				return strtotime(get_gmt_from_date(gmdate($format, $time_from_offset)));
			}
		}

		// Get GMT time to
		public function get_utc_time_to($offset, $format = 'Y-m-d H:i:s', $display = false) {

			// Get local time 23:59:59 today
			$time_to_local = wp_date('Y-m-d 23:59:59');

			// Get local time to
			$time_to_offset = strtotime($offset, strtotime($time_to_local));

			if($display) {

				return gmdate($format, $time_to_offset);

			} else {

				return strtotime(get_gmt_from_date(gmdate($format, $time_to_offset)));
			}
		}
	}

	new WS_Form_Form_Stat();
